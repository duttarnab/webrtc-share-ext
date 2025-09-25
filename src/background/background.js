// Background script for handling WebRTC signaling and session management
const activeSessions = new Map();

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Background received message:', message.type, message);

  switch (message.type) {
    case 'webrtc-offer':
      handleWebRTCOffer(message.offer, sender.tab.id);
      break;

    case 'webrtc-answer':
      handleWebRTCAnswer(message.answer, sender.tab.id);
      break;

    case 'webrtc-ice-candidate':
      handleWebRTCIceCandidate(message.candidate, message.candidateType, sender.tab.id);
      break;

    case 'join-session':
      handleJoinSession(message.sessionId, sender.tab.id);
      break;

    case 'create-session':
      handleCreateSession(sender.tab.id);
      break;
  }
});

function handleWebRTCOffer(offer, senderTabId) {
  // Broadcast offer to all other tabs
  chrome.tabs.query({}, (tabs) => {
    tabs.forEach(tab => {
      if (tab.id && tab.id !== senderTabId) {
        chrome.tabs.sendMessage(tab.id, {
          type: 'webrtc-offer',
          offer: offer,
          senderTabId: senderTabId
        }).catch(err => console.log('Tab not ready:', err));
      }
    });
  });
}

function handleWebRTCAnswer(answer, senderTabId) {
  // Send answer back to the original tab (the one that sent the offer)
  chrome.tabs.sendMessage(senderTabId, {
    type: 'webrtc-answer',
    answer: answer
  }).catch(err => console.log('Tab not ready:', err));
}

function handleWebRTCIceCandidate(candidate, candidateType, senderTabId) {
  // Broadcast ICE candidate to other tabs
  chrome.tabs.query({}, (tabs) => {
    tabs.forEach(tab => {
      if (tab.id && tab.id !== senderTabId) {
        chrome.tabs.sendMessage(tab.id, {
          type: 'webrtc-ice-candidate',
          candidate: candidate,
          candidateType: candidateType
        }).catch(err => console.log('Tab not ready:', err));
      }
    });
  });
}

function handleJoinSession(sessionId, tabId) {
  // In a real implementation, you'd look up the session and connect to the correct peer
  console.log(`Tab ${tabId} joining session ${sessionId}`);
  
  // For now, we'll just acknowledge the join request
  chrome.tabs.sendMessage(tabId, {
    type: 'session-joined',
    sessionId: sessionId
  }).catch(err => console.log('Tab not ready:', err));
}

function handleCreateSession(tabId) {
  const sessionId = generateSessionId();
  activeSessions.set(sessionId, {
    creatorTabId: tabId,
    participants: [tabId],
    createdAt: Date.now()
  });

  chrome.tabs.sendMessage(tabId, {
    type: 'session-created',
    sessionId: sessionId
  }).catch(err => console.log('Tab not ready:', err));
}

function generateSessionId() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

// Clean up old sessions periodically
setInterval(() => {
  const now = Date.now();
  const oneHour = 60 * 60 * 1000;
  
  for (const [sessionId, session] of activeSessions.entries()) {
    if (now - session.createdAt > oneHour) {
      activeSessions.delete(sessionId);
      console.log(`Cleaned up old session: ${sessionId}`);
    }
  }
}, 30 * 60 * 1000); // Check every 30 minutes

console.log('Background script loaded successfully');