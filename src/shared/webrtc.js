export class WebRTCManager {
  constructor() {
    this.localConnection = null;
    this.remoteConnection = null;
    this.localStream = null;
    this.remoteStream = null;
    this.isCaller = false;
    this.onRemoteStream = null;
    this.onStateChange = null;
    this.onError = null;
  }

  getConfig() {
    return {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]
    };
  }

  async initializeAsCaller() {
    this.isCaller = true;
    this.localConnection = new RTCPeerConnection(this.getConfig());
    this.setupConnectionListeners(this.localConnection, 'local');
  }

  async initializeAsCallee() {
    this.isCaller = false;
    this.remoteConnection = new RTCPeerConnection(this.getConfig());
    this.setupConnectionListeners(this.remoteConnection, 'remote');
  }

  setupConnectionListeners(pc, type) {
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.sendIceCandidate(event.candidate, type);
      }
    };

    pc.ontrack = (event) => {
      if (event.streams && event.streams[0]) {
        this.remoteStream = event.streams[0];
        if (this.onRemoteStream) {
          this.onRemoteStream(this.remoteStream);
        }
      }
    };

    pc.onconnectionstatechange = () => {
      this.updateConnectionState();
    };

    pc.oniceconnectionstatechange = () => {
      this.updateConnectionState();
    };

    pc.onsignalingstatechange = () => {
      this.updateConnectionState();
    };
  }

  updateConnectionState() {
    const pc = this.isCaller ? this.localConnection : this.remoteConnection;
    if (!pc) return;

    const state = {
      connected: pc.iceConnectionState === 'connected',
      signalingState: pc.signalingState,
      iceConnectionState: pc.iceConnectionState,
    };

    if (this.onStateChange) {
      this.onStateChange(state);
    }
  }

  async startScreenShare(stream) {
    if (!this.localConnection) {
      throw new Error('Local connection not initialized');
    }

    this.localStream = stream;
    
    stream.getTracks().forEach(track => {
      this.localConnection.addTrack(track, stream);
    });

    if (this.isCaller) {
      await this.createOffer();
    }
  }

  async createOffer() {
    if (!this.localConnection) return;

    try {
      const offer = await this.localConnection.createOffer();
      await this.localConnection.setLocalDescription(offer);
      this.sendOffer(offer);
    } catch (error) {
      console.error('Error creating offer:', error);
      if (this.onError) {
        this.onError('Failed to create offer: ' + error.message);
      }
    }
  }

  async handleOffer(offer) {
    if (!this.remoteConnection) return;

    try {
      await this.remoteConnection.setRemoteDescription(offer);
      const answer = await this.remoteConnection.createAnswer();
      await this.remoteConnection.setLocalDescription(answer);
      this.sendAnswer(answer);
    } catch (error) {
      console.error('Error handling offer:', error);
      if (this.onError) {
        this.onError('Failed to handle offer: ' + error.message);
      }
    }
  }

  async handleAnswer(answer) {
    if (!this.localConnection) return;

    try {
      await this.localConnection.setRemoteDescription(answer);
    } catch (error) {
      console.error('Error handling answer:', error);
      if (this.onError) {
        this.onError('Failed to handle answer: ' + error.message);
      }
    }
  }

  async handleIceCandidate(candidate, type) {
    try {
      const pc = type === 'local' ? this.localConnection : this.remoteConnection;
      if (pc && pc.remoteDescription) {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      }
    } catch (error) {
      console.error('Error adding ICE candidate:', error);
    }
  }

  sendOffer(offer) {
    chrome.runtime.sendMessage({
      type: 'webrtc-offer',
      offer: offer
    });
  }

  sendAnswer(answer) {
    chrome.runtime.sendMessage({
      type: 'webrtc-answer',
      answer: answer
    });
  }

  sendIceCandidate(candidate, type) {
    chrome.runtime.sendMessage({
      type: 'webrtc-ice-candidate',
      candidate: candidate.toJSON(),
      candidateType: type
    });
  }

  setRemoteStreamCallback(callback) {
    this.onRemoteStream = callback;
  }

  setStateChangeCallback(callback) {
    this.onStateChange = callback;
  }

  setErrorCallback(callback) {
    this.onError = callback;
  }

  cleanup() {
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => track.stop());
    }
    if (this.remoteStream) {
      this.remoteStream.getTracks().forEach(track => track.stop());
    }
    if (this.localConnection) {
      this.localConnection.close();
    }
    if (this.remoteConnection) {
      this.remoteConnection.close();
    }
    
    this.localConnection = null;
    this.remoteConnection = null;
    this.localStream = null;
    this.remoteStream = null;
  }
}