package main

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"log"
	"mime"
	"net"
	"net/http"
	"sync"
	"time"

	"github.com/pion/ice/v4"
	"github.com/pion/interceptor"
	"github.com/pion/rtcp"
	"github.com/pion/webrtc/v4"
)

type server struct {
	cfg  config
	api  *webrtc.API
	auth *authorizer
	udp  io.Closer
	ingestLimit *limiter
	watchLimit  *limiter
	mu      sync.Mutex
	streams map[string]*stream
}

type stream struct {
	account string
	session string
	started time.Time
	pc      *webrtc.PeerConnection
	mu        sync.RWMutex
	video     *webrtc.TrackLocalStaticRTP
	audio     *webrtc.TrackLocalStaticRTP
	videoSSRC uint32
	lastPLI   time.Time
	viewers   map[*viewer]struct{}
	closed chan struct{}
	once   sync.Once
}

func newServer(cfg config) (*server, error) {
	if cfg.MaxIngests <= 0 {
		cfg.MaxIngests = 100
	}
	if cfg.MaxViewers <= 0 {
		cfg.MaxViewers = 200
	}

	media := &webrtc.MediaEngine{}
	if err := media.RegisterDefaultCodecs(); err != nil {
		return nil, err
	}

	interceptors := &interceptor.Registry{}
	if err := webrtc.RegisterDefaultInterceptors(media, interceptors); err != nil {
		return nil, err
	}

	settings := webrtc.SettingEngine{}
	settings.SetICETimeouts(4*time.Second, 10*time.Second, 2*time.Second)
	settings.SetIncludeLoopbackCandidate(cfg.Loopback)

	var udp io.Closer
	if cfg.PublicIP != "" {
		mux, err := ice.NewMultiUDPMuxFromPort(cfg.UDPPort)
		if err != nil {
			return nil, err
		}
		udp = mux
		settings.SetICEUDPMux(mux)
		settings.SetNAT1To1IPs([]string{cfg.PublicIP}, webrtc.ICECandidateTypeHost)
		settings.SetLite(true)
	} else {
		top := cfg.UDPPort + 999
		if top > 65535 {
			top = 65535
		}
		if err := settings.SetEphemeralUDPPortRange(uint16(cfg.UDPPort), uint16(top)); err != nil {
			return nil, err
		}
	}

	return &server{
		cfg: cfg,
		api: webrtc.NewAPI(
			webrtc.WithMediaEngine(media),
			webrtc.WithInterceptorRegistry(interceptors),
			webrtc.WithSettingEngine(settings),
		),
		auth:        newAuthorizer(cfg.APIURL),
		udp:         udp,
		ingestLimit: newLimiter(30, time.Minute),
		watchLimit:  newLimiter(60, time.Minute),
		streams:     map[string]*stream{},
	}, nil
}

func (s *server) rtcConfig() webrtc.Configuration {
	if len(s.cfg.STUNURLs) == 0 {
		return webrtc.Configuration{}
	}
	return webrtc.Configuration{ICEServers: []webrtc.ICEServer{{URLs: s.cfg.STUNURLs}}}
}

func (s *server) routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		reply(w, http.StatusOK, map[string]bool{"ok": true})
	})
	// WHIP
	mux.HandleFunc("POST /ingest", s.publish)
	mux.HandleFunc("DELETE /ingest/{session}", s.unpublish)
	// WHEP
	mux.HandleFunc("POST /watch/{id}", s.watch)
	mux.HandleFunc("DELETE /watch/{id}/{session}", s.unwatch)
	mux.HandleFunc("GET /live/{id}", s.live)

	return logRequests(withCORS(mux))
}

func (s *server) publish(w http.ResponseWriter, r *http.Request) {
	if !s.ingestLimit.allow(clientIP(r)) {
		reply(w, http.StatusTooManyRequests, errorBody("too many attempts, wait a moment"))
		return
	}

	account, err := s.authorize(r)
	if err != nil {
		refuse(w, err)
		return
	}

	if mt, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type")); mt != "application/sdp" {
		reply(w, http.StatusUnsupportedMediaType, errorBody("send the offer as application/sdp"))
		return
	}
	offer, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 64<<10))
	if err != nil {
		reply(w, http.StatusRequestEntityTooLarge, errorBody("that offer is too big"))
		return
	}

	s.mu.Lock()
	_, replacing := s.streams[account]
	full := len(s.streams) >= s.cfg.MaxIngests && !replacing
	s.mu.Unlock()
	if full {
		reply(w, http.StatusServiceUnavailable, errorBody("the media server is full right now, try again soon"))
		return
	}

	pc, err := s.api.NewPeerConnection(s.rtcConfig())
	if err != nil {
		log.Printf("new peer connection: %v", err)
		reply(w, http.StatusInternalServerError, errorBody("couldn't start the stream"))
		return
	}

	st := &stream{
		account: account,
		session: newID(),
		started: time.Now(),
		pc:      pc,
		closed:  make(chan struct{}),
		viewers: map[*viewer]struct{}{},
	}

	pc.OnTrack(func(remote *webrtc.TrackRemote, _ *webrtc.RTPReceiver) { s.receive(st, remote) })
	pc.OnConnectionStateChange(func(state webrtc.PeerConnectionState) {
		if state == webrtc.PeerConnectionStateFailed || state == webrtc.PeerConnectionStateClosed {
			s.drop(st)
		}
	})

	answer, err := negotiate(pc, string(offer))
	if err != nil {
		st.stop()
		log.Printf("ingest %s: %v", account, err)
		reply(w, http.StatusBadRequest, errorBody("couldn't use that offer"))
		return
	}

	s.replace(st)
	log.Printf("ingest %s: live (session %s)", account, st.session)

	w.Header().Set("Content-Type", "application/sdp")
	w.Header().Set("Location", s.cfg.PublicURL+"/ingest/"+st.session)
	w.WriteHeader(http.StatusCreated)
	io.WriteString(w, answer)
}

func negotiate(pc *webrtc.PeerConnection, offer string) (string, error) {
	if err := pc.SetRemoteDescription(webrtc.SessionDescription{Type: webrtc.SDPTypeOffer, SDP: offer}); err != nil {
		return "", err
	}
	answer, err := pc.CreateAnswer(nil)
	if err != nil {
		return "", err
	}

	gathered := webrtc.GatheringCompletePromise(pc)
	if err := pc.SetLocalDescription(answer); err != nil {
		return "", err
	}

	select {
	case <-gathered:
	case <-time.After(6 * time.Second):
		log.Printf("ice gathering timed out, using candidates found so far")
	}
	return pc.LocalDescription().SDP, nil
}

func (s *server) receive(st *stream, remote *webrtc.TrackRemote) {
	kind := remote.Kind()
	local, err := webrtc.NewTrackLocalStaticRTP(remote.Codec().RTPCodecCapability, kind.String(), "kiln-"+st.account)
	if err != nil {
		log.Printf("ingest %s: %v", st.account, err)
		return
	}

	st.mu.Lock()
	if kind == webrtc.RTPCodecTypeVideo {
		st.video = local
		st.videoSSRC = uint32(remote.SSRC())
	} else {
		st.audio = local
	}
	st.mu.Unlock()
	log.Printf("ingest %s: receiving %s", st.account, remote.Codec().MimeType)

	if kind == webrtc.RTPCodecTypeVideo {
		go st.keyframeLoop()
	}

	buf := make([]byte, 1500)
	for {
		n, _, err := remote.Read(buf)
		if err != nil {
			return
		}
		if _, err := local.Write(buf[:n]); err != nil && !errors.Is(err, io.ErrClosedPipe) {
			return
		}
	}
}

func (st *stream) keyframeLoop() {
	ticker := time.NewTicker(3 * time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-st.closed:
			return
		case <-ticker.C:
			st.requestKeyframe()
		}
	}
}

func (st *stream) requestKeyframe() {
	st.mu.Lock()
	ssrc := st.videoSSRC
	if ssrc == 0 || time.Since(st.lastPLI) < time.Second {
		st.mu.Unlock()
		return
	}
	st.lastPLI = time.Now()
	st.mu.Unlock()

	_ = st.pc.WriteRTCP([]rtcp.Packet{&rtcp.PictureLossIndication{MediaSSRC: ssrc}})
}

func (st *stream) tracks() (video, audio *webrtc.TrackLocalStaticRTP) {
	st.mu.RLock()
	defer st.mu.RUnlock()
	return st.video, st.audio
}

func (st *stream) waitForTracks(max time.Duration) (video, audio *webrtc.TrackLocalStaticRTP) {
	deadline := time.Now().Add(max)
	for {
		video, audio = st.tracks()
		if (video != nil && audio != nil) || time.Since(st.started) > 4*time.Second || time.Now().After(deadline) {
			return video, audio
		}
		select {
		case <-st.closed:
			return video, audio
		case <-time.After(100 * time.Millisecond):
		}
	}
}

func (s *server) unpublish(w http.ResponseWriter, r *http.Request) {
	account, err := s.authorize(r)
	if err != nil {
		refuse(w, err)
		return
	}

	s.mu.Lock()
	st := s.streams[account]
	s.mu.Unlock()
	if st == nil || st.session != r.PathValue("session") {
		reply(w, http.StatusNotFound, errorBody("that stream isn't running"))
		return
	}

	s.drop(st)
	log.Printf("ingest %s: stopped by the publisher", account)
	w.WriteHeader(http.StatusOK)
}

func (s *server) live(w http.ResponseWriter, r *http.Request) {
	s.mu.Lock()
	st := s.streams[r.PathValue("id")]
	s.mu.Unlock()

	w.Header().Set("Cache-Control", "no-store")

	if st == nil {
		reply(w, http.StatusOK, map[string]any{"live": false})
		return
	}

	st.mu.RLock()
	defer st.mu.RUnlock()

	body := map[string]any{
		"live":    st.video != nil || st.audio != nil,
		"since":   st.started.UTC().Format(time.RFC3339),
		"viewers": len(st.viewers),
	}
	if st.video != nil {
		body["video"] = st.video.Codec().MimeType
	}
	if st.audio != nil {
		body["audio"] = st.audio.Codec().MimeType
	}
	reply(w, http.StatusOK, body)
}

func (s *server) authorize(r *http.Request) (string, error) {
	key, err := streamKey(r)
	if err != nil {
		return "", err
	}
	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()
	return s.auth.authorize(ctx, key)
}

func (s *server) replace(st *stream) {
	s.mu.Lock()
	old := s.streams[st.account]
	s.streams[st.account] = st
	s.mu.Unlock()

	if old != nil {
		log.Printf("ingest %s: a new stream took over from session %s", st.account, old.session)
		old.stop()
	}
}

func (s *server) drop(st *stream) {
	s.mu.Lock()
	if s.streams[st.account] == st {
		delete(s.streams, st.account)
	}
	s.mu.Unlock()
	st.stop()
}

func (st *stream) stop() {
	st.once.Do(func() {
		close(st.closed)
		_ = st.pc.Close()

		st.mu.Lock()
		viewers := st.viewers
		st.viewers = map[*viewer]struct{}{}
		st.mu.Unlock()
		for v := range viewers {
			v.stop()
		}
	})
}

func (s *server) close() {
	s.mu.Lock()
	all := make([]*stream, 0, len(s.streams))
	for _, st := range s.streams {
		all = append(all, st)
	}
	s.streams = map[string]*stream{}
	s.mu.Unlock()

	for _, st := range all {
		st.stop()
	}
	if s.udp != nil {
		_ = s.udp.Close()
	}
}

func withCORS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Access-Control-Allow-Origin", "*")
		h.Set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")
		h.Set("Access-Control-Allow-Headers", "Authorization, Content-Type")
		h.Set("Access-Control-Expose-Headers", "Location")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func errorBody(message string) map[string]string { return map[string]string{"error": message} }

func reply(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}

func refuse(w http.ResponseWriter, err error) {
	var ae *authError
	if errors.As(err, &ae) {
		if ae.status == http.StatusUnauthorized {
			w.Header().Set("WWW-Authenticate", `Bearer realm="kiln"`)
		}
		reply(w, ae.status, errorBody(ae.message))
		return
	}
	log.Printf("ingest: %v", err)
	reply(w, http.StatusInternalServerError, errorBody("something went wrong"))
}

func newID() string {
	b := make([]byte, 8)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func clientIP(r *http.Request) string {
	if ip := r.Header.Get("CF-Connecting-IP"); ip != "" {
		return ip
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

type limiter struct {
	mu   sync.Mutex
	max  int
	per  time.Duration
	hits map[string][]time.Time
}

func newLimiter(max int, per time.Duration) *limiter {
	return &limiter{max: max, per: per, hits: map[string][]time.Time{}}
}

func (l *limiter) allow(key string) bool {
	l.mu.Lock()
	defer l.mu.Unlock()

	now := time.Now()
	cutoff := now.Add(-l.per)

	recent := l.hits[key][:0]
	for _, t := range l.hits[key] {
		if t.After(cutoff) {
			recent = append(recent, t)
		}
	}
	if len(recent) >= l.max {
		l.hits[key] = recent
		return false
	}
	l.hits[key] = append(recent, now)

	if len(l.hits) > 10000 {
		for k, times := range l.hits {
			if len(times) == 0 || times[len(times)-1].Before(cutoff) {
				delete(l.hits, k)
			}
		}
	}
	return true
}
