package main

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/pion/rtp"
	"github.com/pion/webrtc/v4"
)

func fakeAPI() *httptest.Server {
	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch r.Header.Get("Authorization") {
		case "Bearer good-key":
			io.WriteString(w, `{"ingest":{"id":"42"}}`)
		case "Bearer no-scope":
			w.WriteHeader(http.StatusForbidden)
			io.WriteString(w, `{"error":"This API key doesn't have the user:ingests scope"}`)
		default:
			w.WriteHeader(http.StatusUnauthorized)
			io.WriteString(w, `{"error":"Unauthorized"}`)
		}
	}))
}

func send(t *testing.T, method, url, key, contentType, body string) *http.Response {
	t.Helper()
	req, _ := http.NewRequest(method, url, strings.NewReader(body))
	if key != "" {
		req.Header.Set("Authorization", "Bearer "+key)
	}
	if contentType != "" {
		req.Header.Set("Content-Type", contentType)
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	return res
}

type publisher struct {
	pc       *webrtc.PeerConnection
	location string
	done     chan struct{}
}

func startPublisher(t, top *testing.T, base, key string) *publisher {
	t.Helper()

	settings := webrtc.SettingEngine{}
	settings.SetIncludeLoopbackCandidate(true)
	pc, err := webrtc.NewAPI(webrtc.WithSettingEngine(settings)).NewPeerConnection(webrtc.Configuration{})
	if err != nil {
		t.Fatal(err)
	}

	video, _ := webrtc.NewTrackLocalStaticRTP(webrtc.RTPCodecCapability{MimeType: webrtc.MimeTypeVP8, ClockRate: 90000}, "video", "test")
	audio, _ := webrtc.NewTrackLocalStaticRTP(webrtc.RTPCodecCapability{MimeType: webrtc.MimeTypeOpus, ClockRate: 48000, Channels: 2}, "audio", "test")
	sendOnly := webrtc.RTPTransceiverInit{Direction: webrtc.RTPTransceiverDirectionSendonly}
	for _, track := range []*webrtc.TrackLocalStaticRTP{video, audio} {
		if _, err := pc.AddTransceiverFromTrack(track, sendOnly); err != nil {
			t.Fatal(err)
		}
	}

	offer, err := pc.CreateOffer(nil)
	if err != nil {
		t.Fatal(err)
	}
	gathered := webrtc.GatheringCompletePromise(pc)
	if err := pc.SetLocalDescription(offer); err != nil {
		t.Fatal(err)
	}
	<-gathered

	res := send(t, http.MethodPost, base+"/ingest", key, "application/sdp", pc.LocalDescription().SDP)
	defer res.Body.Close()
	answer, _ := io.ReadAll(res.Body)
	if res.StatusCode != http.StatusCreated {
		t.Fatalf("publish answered %d: %s", res.StatusCode, answer)
	}
	if err := pc.SetRemoteDescription(webrtc.SessionDescription{Type: webrtc.SDPTypeAnswer, SDP: string(answer)}); err != nil {
		t.Fatal(err)
	}

	p := &publisher{pc: pc, location: res.Header.Get("Location"), done: make(chan struct{})}

	go func() {
		ticker := time.NewTicker(20 * time.Millisecond)
		defer ticker.Stop()
		var seq uint16
		for {
			select {
			case <-p.done:
				return
			case <-ticker.C:
				seq++
				header := rtp.Header{Version: 2, Marker: true, SequenceNumber: seq, Timestamp: uint32(seq) * 1800}
				_ = video.WriteRTP(&rtp.Packet{Header: header, Payload: []byte{0x10, 0x00, 0x01, 0x02}})
				_ = audio.WriteRTP(&rtp.Packet{Header: header, Payload: []byte{0xf8, 0xff, 0xfe}})
			}
		}
	}()

	top.Cleanup(func() {
		select {
		case <-p.done:
		default:
			close(p.done)
		}
		_ = pc.Close()
	})
	return p
}

type watcher struct {
	pc       *webrtc.PeerConnection
	location string
	video    atomic.Int32
	audio    atomic.Int32
}

func startWatcher(t, top *testing.T, base, account string) *watcher {
	t.Helper()

	settings := webrtc.SettingEngine{}
	settings.SetIncludeLoopbackCandidate(true)
	pc, err := webrtc.NewAPI(webrtc.WithSettingEngine(settings)).NewPeerConnection(webrtc.Configuration{})
	if err != nil {
		t.Fatal(err)
	}
	w := &watcher{pc: pc}

	recvOnly := webrtc.RTPTransceiverInit{Direction: webrtc.RTPTransceiverDirectionRecvonly}
	for _, kind := range []webrtc.RTPCodecType{webrtc.RTPCodecTypeVideo, webrtc.RTPCodecTypeAudio} {
		if _, err := pc.AddTransceiverFromKind(kind, recvOnly); err != nil {
			t.Fatal(err)
		}
	}

	pc.OnTrack(func(track *webrtc.TrackRemote, _ *webrtc.RTPReceiver) {
		counter := &w.audio
		if track.Kind() == webrtc.RTPCodecTypeVideo {
			counter = &w.video
		}
		for {
			if _, _, err := track.ReadRTP(); err != nil {
				return
			}
			counter.Add(1)
		}
	})

	offer, err := pc.CreateOffer(nil)
	if err != nil {
		t.Fatal(err)
	}
	gathered := webrtc.GatheringCompletePromise(pc)
	if err := pc.SetLocalDescription(offer); err != nil {
		t.Fatal(err)
	}
	<-gathered

	res := send(t, http.MethodPost, base+"/watch/"+account, "", "application/sdp", pc.LocalDescription().SDP)
	defer res.Body.Close()
	answer, _ := io.ReadAll(res.Body)
	if res.StatusCode != http.StatusCreated {
		t.Fatalf("watch answered %d: %s", res.StatusCode, answer)
	}
	if err := pc.SetRemoteDescription(webrtc.SessionDescription{Type: webrtc.SDPTypeAnswer, SDP: string(answer)}); err != nil {
		t.Fatal(err)
	}

	w.location = res.Header.Get("Location")
	top.Cleanup(func() { _ = pc.Close() })
	return w
}

func waitFor(t *testing.T, what string, ok func() bool) {
	t.Helper()
	deadline := time.Now().Add(15 * time.Second)
	for time.Now().Before(deadline) {
		if ok() {
			return
		}
		time.Sleep(100 * time.Millisecond)
	}
	t.Fatalf("timed out waiting for %s", what)
}

func liveStatus(t *testing.T, base string) map[string]any {
	t.Helper()
	res := send(t, http.MethodGet, base+"/live/42", "", "", "")
	defer res.Body.Close()
	var body map[string]any
	if err := json.NewDecoder(res.Body).Decode(&body); err != nil {
		t.Fatal(err)
	}
	return body
}

func waitLive(t *testing.T, base string, want bool) map[string]any {
	t.Helper()
	deadline := time.Now().Add(15 * time.Second)
	for time.Now().Before(deadline) {
		if status := liveStatus(t, base); status["live"] == want {
			return status
		}
		time.Sleep(100 * time.Millisecond)
	}
	t.Fatalf("/live/42 never became live=%v", want)
	return nil
}

func TestWHIPIngest(t *testing.T) {
	top := t

	api := fakeAPI()
	defer api.Close()

	srv, err := newServer(config{
		Port: "0", APIURL: api.URL, PublicURL: "http://media.test", UDPPort: 45701, MaxIngests: 5, Loopback: true,
	})
	if err != nil {
		t.Fatal(err)
	}
	defer srv.close()
	ts := httptest.NewServer(srv.routes())
	defer ts.Close()

	t.Run("turns away keys that don't work", func(t *testing.T) {
		for _, c := range []struct {
			key    string
			status int
		}{{"", 401}, {"wrong", 401}, {"no-scope", 403}} {
			res := send(t, http.MethodPost, ts.URL+"/ingest", c.key, "application/sdp", "v=0")
			res.Body.Close()
			if res.StatusCode != c.status {
				t.Errorf("key %q: got %d, want %d", c.key, res.StatusCode, c.status)
			}
		}
	})

	t.Run("wants an sdp offer", func(t *testing.T) {
		res := send(t, http.MethodPost, ts.URL+"/ingest", "good-key", "text/plain", "hi")
		res.Body.Close()
		if res.StatusCode != http.StatusUnsupportedMediaType {
			t.Errorf("got %d", res.StatusCode)
		}
	})

	t.Run("nobody is live at first", func(t *testing.T) {
		if status := liveStatus(t, ts.URL); status["live"] != false {
			t.Errorf("got %v", status)
		}
	})

	var first *publisher

	t.Run("takes a stream in", func(t *testing.T) {
		first = startPublisher(t, top, ts.URL, "good-key")
		if !strings.HasPrefix(first.location, "http://media.test/ingest/") {
			t.Errorf("location was %q", first.location)
		}

		status := waitLive(t, ts.URL, true)
		if status["video"] != "video/VP8" || status["audio"] != "audio/opus" {
			t.Errorf("got %v", status)
		}
	})

	t.Run("nobody can watch what isn't live", func(t *testing.T) {
		res := send(t, http.MethodPost, ts.URL+"/watch/99", "", "application/sdp", "v=0")
		res.Body.Close()
		if res.StatusCode != http.StatusNotFound {
			t.Errorf("got %d", res.StatusCode)
		}
	})

	t.Run("a viewer gets the video and audio, with no key", func(t *testing.T) {
		res := send(t, http.MethodPost, ts.URL+"/watch/42", "", "text/plain", "hi")
		res.Body.Close()
		if res.StatusCode != http.StatusUnsupportedMediaType {
			t.Errorf("wrong content type answered %d", res.StatusCode)
		}

		w := startWatcher(t, top, ts.URL, "42")
		if !strings.HasPrefix(w.location, "http://media.test/watch/42/") {
			t.Errorf("location was %q", w.location)
		}

		waitFor(t, "video and audio to reach the viewer", func() bool { return w.video.Load() > 5 && w.audio.Load() > 5 })

		if status := liveStatus(t, ts.URL); status["viewers"] != float64(1) {
			t.Errorf("viewers: %v", status["viewers"])
		}

		del := send(t, http.MethodDelete, ts.URL+strings.TrimPrefix(w.location, "http://media.test"), "", "", "")
		del.Body.Close()
		if del.StatusCode != http.StatusOK {
			t.Errorf("leaving answered %d", del.StatusCode)
		}
		if status := liveStatus(t, ts.URL); status["viewers"] != float64(0) {
			t.Errorf("viewers after leaving: %v", status["viewers"])
		}
	})

	var second *publisher

	t.Run("a new stream takes over, one ingest per account", func(t *testing.T) {
		second = startPublisher(t, top, ts.URL, "good-key")
		time.Sleep(500 * time.Millisecond)

		res := send(t, http.MethodDelete, ts.URL+strings.TrimPrefix(first.location, "http://media.test"), "good-key", "", "")
		res.Body.Close()
		if res.StatusCode != http.StatusNotFound {
			t.Errorf("old session answered %d", res.StatusCode)
		}
		waitLive(t, ts.URL, true)
	})

	t.Run("the publisher can stop", func(t *testing.T) {
		url := ts.URL + strings.TrimPrefix(second.location, "http://media.test")
		res := send(t, http.MethodDelete, url, "good-key", "", "")
		defer res.Body.Close()
		if res.StatusCode != http.StatusOK {
			b, _ := io.ReadAll(res.Body)
			t.Fatalf("delete answered %d: %s", res.StatusCode, b)
		}
		waitLive(t, ts.URL, false)
	})
}
