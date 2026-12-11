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
	mu      sync.Mutex
	streams map[string]*stream
}

type stream struct {
	account string
	session string
	started time.Time
	pc      *webrtc.PeerConnection
	mu    sync.RWMutex
	video *webrtc.TrackLocalStaticRTP
	audio *webrtc.TrackLocalStaticRTP
	closed chan struct{}
	once   sync.Once
}

func newServer(cfg config) (*server, error) {
	media := &webrtc.MediaEngine{}
	if err := media.RegisterDefaultCodecs(); err != nil {
		return nil, err
	}

	interceptors := &interceptor.Registry{}
	if err := webrtc.RegisterDefaultInterceptors(media, interceptors); err != nil {
		return nil, err
	}

	udp, err := ice.NewMultiUDPMuxFromPort(cfg.UDPPort)
	if err != nil {
		return nil, err
	}

	settings := webrtc.SettingEngine{}
	settings.SetICEUDPMux(udp)
	settings.SetICETimeouts(4*time.Second, 10*time.Second, 2*time.Second)
	settings.SetIncludeLoopbackCandidate(cfg.Loopback)
	if cfg.PublicIP != "" {
		settings.SetNAT1To1IPs([]string{cfg.PublicIP}, webrtc.ICECandidateTypeHost)
		settings.SetLite(true)
	}

	return &server{
		cfg: cfg,
		api: webrtc.NewAPI(
			webrtc.WithMediaEngine(media),
			webrtc.WithInterceptorRegistry(interceptors),
			webrtc.WithSettingEngine(settings),
		),
		auth:    newAuthorizer(cfg.APIURL),
		udp:     udp,
		streams: map[string]*stream{},
	}, nil
}

func (s *server) routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		reply(w, http.StatusOK, map[string]bool{"ok": true})
	})
	mux.HandleFunc("POST /ingest", s.publish)
	mux.HandleFunc("DELETE /ingest/{session}", s.unpublish)
	mux.HandleFunc("GET /live/{id}", s.live)

	return logRequests(withCORS(mux))
}

func (s *server) publish(w http.ResponseWriter, r *http.Request) {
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

	pc, err := s.api.NewPeerConnection(webrtc.Configuration{})
	if err != nil {
		log.Printf("new peer connection: %v", err)
		reply(w, http.StatusInternalServerError, errorBody("couldn't start the stream"))
		return
	}

	st := &stream{account: account, session: newID(), started: time.Now(), pc: pc, closed: make(chan struct{})}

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
	case <-time.After(5 * time.Second):
		return "", errors.New("timed out gathering candidates")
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
	} else {
		st.audio = local
	}
	st.mu.Unlock()
	log.Printf("ingest %s: receiving %s", st.account, remote.Codec().MimeType)

	if kind == webrtc.RTPCodecTypeVideo {
		go st.askForKeyframes(remote)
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

func (st *stream) askForKeyframes(remote *webrtc.TrackRemote) {
	ticker := time.NewTicker(3 * time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-st.closed:
			return
		case <-ticker.C:
			_ = st.pc.WriteRTCP([]rtcp.Packet{&rtcp.PictureLossIndication{MediaSSRC: uint32(remote.SSRC())}})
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

	body := map[string]any{"live": st.video != nil || st.audio != nil, "since": st.started.UTC().Format(time.RFC3339)}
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
	_ = s.udp.Close()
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
