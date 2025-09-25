// Content script to handle WebRTC messages from background
import { WebRTCManager } from '../shared/webrtc.js';

let webrtcManager = null;
let currentSessionId = null;

function initializeWebRTC() {
  if (!webrtcManager) {
    webrtcManager = new WebRTCManager();
    
    webrtcManager.setRemoteStreamCallback((stream) => {
      console.log('Remote stream received in content script');
      
      // Create a video element to display the remote stream
      let videoElement = document.getElementById('p2p-remote-video');
      if (!videoElement) {
        videoElement = document.createElement('video');
        videoElement.id = 'p2p-remote-video';
        videoElement.autoplay = true;
        videoElement.muted = true;
        videoElement.style.position = 'fixed';
        videoElement.style.bottom = '20px';
        videoElement.style.right = '20px';
        videoElement.style.width = '300px';
        videoElement.style.zIndex = '10000';
        videoElement.style.border = '2px solid #007bff';
        videoElement.style.borderRadius = '8px';
        videoElement.style.boxShadow = '0 4px 12px rgba(0,0,0,0.3)';
        document.body.appendChild(videoElement);
      }
      
      videoElement.srcObject = stream;
    });
    
    webrtcManager.setStateChangeCallback((state) => {
      console.log('WebRTC state changed:', state);
    });
    
    webrtcManager.setErrorCallback((error) => {
      console.error('WebRTC error:', error);
    });
  }
  return webrtcManager;
}

// Listen for messages from background script
chrome.runtime.onMessage.addListener(async (message, sender, sendResponse) => {
  const webrtc = initializeWebRTC();
  
  console.log('Content script received message:', message.type);

  switch (message.type) {
    case 'webrtc-offer':
      try {
        await webrtc.initializeAsCallee();
        await webrtc.handleOffer(message.offer);
      } catch (error) {
        console.error('Error handling offer in content script:', error);
      }
      break;
      
    case 'webrtc-answer':
      try {
        await webrtc.handleAnswer(message.answer);
      } catch (error) {
        console.error('Error handling answer in content script:', error);
      }
      break;
      
    case 'webrtc-ice-candidate':
      try {
        await webrtc.handleIceCandidate(message.candidate, message.candidateType);
      } catch (error) {
        console.error('Error handling ICE candidate in content script:', error);
      }
      break;
      
    case 'session-joined':
      currentSessionId = message.sessionId;
      console.log(`Joined session: ${currentSessionId}`);
      break;
      
    case 'session-created':
      currentSessionId = message.sessionId;
      console.log(`Created session: ${currentSessionId}`);
      break;
  }
});

// Clean up when page is unloaded
window.addEventListener('beforeunload', () => {
  if (webrtcManager) {
    webrtcManager.cleanup();
  }
});

console.log('P2P Screen Share content script loaded');