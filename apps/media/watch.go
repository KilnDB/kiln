package main

import (
	"io"
	"log"
	"mime"
	"net/http"
	"sync"
	"time"

	"github.com/pion/rtcp"
	"github.com/pion/webrtc/v4"
)

type viewer struct {
	session string
	stream  *stream
	pc      *webrtc.PeerConnection
	once    sync.Once
}

func (v *viewer) stop() { v.once.Do(func() { _ = v.pc.Close() }) }

func (s *server) watch(w http.ResponseWriter, r *http.Request) {
	if !s.watchLimit.allow(clientIP(r)) {
		reply(w, http.StatusTooManyRequests, errorBody("too many attempts, wait a moment"))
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

	id := r.PathValue("id")
	s.mu.Lock()
	st := s.streams[id]
	s.mu.Unlock()
	if st == nil {
		reply(w, http.StatusNotFound, errorBody("that stream isn't live"))
		return
	}

	video, audio := st.waitForTracks(2 * time.Second)
	if video == nil && audio == nil {
		reply(w, http.StatusNotFound, errorBody("that stream isn't live"))
		return
	}

	st.mu.RLock()
	full := len(st.viewers) >= s.cfg.MaxViewers
	st.mu.RUnlock()
	if full {
		reply(w, http.StatusServiceUnavailable, errorBody("too many people are watching this stream right now"))
		return
	}

	pc, err := s.api.NewPeerConnection(webrtc.Configuration{})
	if err != nil {
		log.Printf("new peer connection: %v", err)
		reply(w, http.StatusInternalServerError, errorBody("couldn't start the stream"))
		return
	}

	v := &viewer{session: newID(), stream: st, pc: pc}

	for _, track := range []*webrtc.TrackLocalStaticRTP{video, audio} {
		if track == nil {
			continue
		}
		sender, err := pc.AddTrack(track)
		if err != nil {
			v.stop()
			reply(w, http.StatusInternalServerError, errorBody("couldn't start the stream"))
			return
		}
		go v.readRTCP(sender)
	}

	pc.OnConnectionStateChange(func(state webrtc.PeerConnectionState) {
		switch state {
		case webrtc.PeerConnectionStateConnected:
			st.requestKeyframe()
		case webrtc.PeerConnectionStateFailed, webrtc.PeerConnectionStateClosed:
			s.leave(v)
		}
	})

	answer, err := negotiate(pc, string(offer))
	if err != nil {
		v.stop()
		log.Printf("watch %s: %v", id, err)
		reply(w, http.StatusBadRequest, errorBody("couldn't use that offer"))
		return
	}

	st.mu.Lock()
	select {
	case <-st.closed:
		st.mu.Unlock()
		v.stop()
		reply(w, http.StatusNotFound, errorBody("that stream isn't live"))
		return
	default:
		st.viewers[v] = struct{}{}
	}
	st.mu.Unlock()

	w.Header().Set("Content-Type", "application/sdp")
	w.Header().Set("Location", s.cfg.PublicURL+"/watch/"+id+"/"+v.session)
	w.WriteHeader(http.StatusCreated)
	io.WriteString(w, answer)
}

func (v *viewer) readRTCP(sender *webrtc.RTPSender) {
	for {
		packets, _, err := sender.ReadRTCP()
		if err != nil {
			return
		}
		for _, p := range packets {
			switch p.(type) {
			case *rtcp.PictureLossIndication, *rtcp.FullIntraRequest:
				v.stream.requestKeyframe()
			}
		}
	}
}

func (s *server) unwatch(w http.ResponseWriter, r *http.Request) {
	s.mu.Lock()
	st := s.streams[r.PathValue("id")]
	s.mu.Unlock()

	if st != nil {
		st.mu.RLock()
		var found *viewer
		for v := range st.viewers {
			if v.session == r.PathValue("session") {
				found = v
				break
			}
		}
		st.mu.RUnlock()

		if found != nil {
			s.leave(found)
			w.WriteHeader(http.StatusOK)
			return
		}
	}
	reply(w, http.StatusNotFound, errorBody("that viewer isn't connected"))
}

func (s *server) leave(v *viewer) {
	v.stream.mu.Lock()
	delete(v.stream.viewers, v)
	v.stream.mu.Unlock()
	v.stop()
}
