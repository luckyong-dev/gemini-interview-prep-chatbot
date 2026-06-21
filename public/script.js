const form = document.getElementById('chat-form');
const input = document.getElementById('user-input');
const chatBox = document.getElementById('chat-box');

// Keeps track of the history array to send to /api/chat
let conversationHistory = [];

// Initialize the Chat interface with a professional Welcome Screen
function initChat() {
  const welcomeHtml = `
    <div class="welcome-screen">
      <h3>Siap Menghadapi Wawancara Kerja? 💼</h3>
      <p>Halo! Saya adalah <strong>Interview Prep Bot</strong>. Saya akan membantu Anda menyusun jawaban terbaik dan berlatih dengan memberikan umpan balik menggunakan metode <strong>STAR</strong>.</p>
      <p style="font-size: 13px; margin-bottom: 12px; font-weight: 600; color: #475569;">Pilih salah satu opsi simulasi di bawah:</p>
      <div class="suggestion-chips">
        <button class="suggestion-chip" onclick="selectSuggestion('Junior Software Engineer')">💻 Junior Software Engineer</button>
        <button class="suggestion-chip" onclick="selectSuggestion('Product Manager (Mid-Level)')">📈 Product Manager (Mid-Level)</button>
        <button class="suggestion-chip" onclick="selectSuggestion('Digital Marketing Specialist (Fresh Graduate)')">🎯 Digital Marketing Specialist (Fresh Graduate)</button>
      </div>
    </div>
  `;
  chatBox.innerHTML = welcomeHtml;
}

// Handler when user clicks on a suggestion chip
window.selectSuggestion = function (roleName) {
  const promptMessage = `Halo! Saya ingin berlatih interview untuk posisi ${roleName}.`;
  input.value = promptMessage;
  form.dispatchEvent(new Event('submit'));
};

form.addEventListener('submit', async function (e) {
  e.preventDefault();

  const userMessage = input.value.trim();
  if (!userMessage) return;

  // Add the user's message to the chat box
  appendMessage('user', userMessage);
  input.value = '';

  // Show a temporary bot message with a loading animation
  const loadingHtml = `
    <div class="typing-loader">
      <span></span>
      <span></span>
      <span></span>
    </div>
  `;
  const thinkingMessageElement = appendMessage('bot', loadingHtml, true);

  // Prepare the message payload for the backend
  const userPayload = { role: 'user', text: userMessage };

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        conversation: [...conversationHistory, userPayload]
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    if (data && data.result) {
      // Replace the loader with the formatted HTML AI response
      thinkingMessageElement.innerHTML = formatMarkdown(data.result);

      // Update the local conversation history
      conversationHistory.push(userPayload);
      conversationHistory.push({ role: 'model', text: data.result });
    } else {
      throw new Error('No response result received.');
    }
  } catch (error) {
    console.error('Error fetching chat response:', error);
    // Replace the loader with the error message
    thinkingMessageElement.textContent = 'Gagal memuat tanggapan dari server. Silakan coba kembali.';
  }
});

function appendMessage(sender, content, isHTML = false) {
  // Remove the welcome screen if it's currently showing
  const welcome = chatBox.querySelector('.welcome-screen');
  if (welcome) {
    chatBox.innerHTML = '';
  }

  // Create a wrapper div to clear floats properly for each message row
  const wrapper = document.createElement('div');
  wrapper.classList.add('message-wrapper');

  const msg = document.createElement('div');
  msg.classList.add('message', sender);
  
  if (isHTML) {
    msg.innerHTML = content;
  } else {
    msg.textContent = content;
  }

  wrapper.appendChild(msg);
  chatBox.appendChild(wrapper);

  // Auto-scroll to the bottom of the chat box
  chatBox.scrollTop = chatBox.scrollHeight;

  return msg; // Return the message element to update its content later
}

// Client-side markdown formatter
function formatMarkdown(text) {
  // Convert HTML special characters to prevent XSS
  const safeText = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const lines = safeText.split('\n');
  let result = [];
  let inUl = false;
  let inOl = false;

  for (let line of lines) {
    const trimmed = line.trim();

    // Check for Headings
    if (trimmed.startsWith('### ')) {
      if (inUl) { result.push('</ul>'); inUl = false; }
      if (inOl) { result.push('</ol>'); inOl = false; }
      result.push(`<h3>${parseInline(trimmed.substring(4))}</h3>`);
      continue;
    }
    if (trimmed.startsWith('## ')) {
      if (inUl) { result.push('</ul>'); inUl = false; }
      if (inOl) { result.push('</ol>'); inOl = false; }
      result.push(`<h2>${parseInline(trimmed.substring(3))}</h2>`);
      continue;
    }
    if (trimmed.startsWith('# ')) {
      if (inUl) { result.push('</ul>'); inUl = false; }
      if (inOl) { result.push('</ol>'); inOl = false; }
      result.push(`<h1>${parseInline(trimmed.substring(2))}</h1>`);
      continue;
    }

    // Check for Unordered List items
    const ulMatch = line.match(/^(\s*)[\*\-]\s+(.*)$/);
    if (ulMatch) {
      if (inOl) { result.push('</ol>'); inOl = false; }
      if (!inUl) { result.push('<ul>'); inUl = true; }
      result.push(`<li>${parseInline(ulMatch[2])}</li>`);
      continue;
    }

    // Check for Ordered List items
    const olMatch = line.match(/^(\s*)\d+\.\s+(.*)$/);
    if (olMatch) {
      if (inUl) { result.push('</ul>'); inUl = false; }
      if (!inOl) { result.push('<ol>'); inOl = true; }
      result.push(`<li>${parseInline(olMatch[2])}</li>`);
      continue;
    }

    // Empty lines
    if (trimmed === '') {
      if (inUl) { result.push('</ul>'); inUl = false; }
      if (inOl) { result.push('</ol>'); inOl = false; }
      result.push('<br>');
      continue;
    }

    // If it's a regular line but list tags are still open, close them
    if (inUl) { result.push('</ul>'); inUl = false; }
    if (inOl) { result.push('</ol>'); inOl = false; }

    // Normal paragraph line
    result.push(`<p>${parseInline(trimmed)}</p>`);
  }

  // Close any remaining list tags at the end of the text
  if (inUl) result.push('</ul>');
  if (inOl) result.push('</ol>');

  let finalHtml = result.join('\n');
  
  // Cleanup empty tags and collapse excess consecutive line breaks
  finalHtml = finalHtml.replace(/<p><\/p>/g, '');
  finalHtml = finalHtml.replace(/(<br>\s*){2,}/g, '<br>');

  return finalHtml;
}

// Function to handle inline styles: Bold, Italic, Code, Links
function parseInline(text) {
  let parsed = text;
  // Bold: **text**
  parsed = parsed.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  // Italic: *text* or _text_
  parsed = parsed.replace(/\*(.*?)\*/g, '<em>$1</em>');
  parsed = parsed.replace(/_(.*?)_/g, '<em>$1</em>');
  // Inline Code: `code`
  parsed = parsed.replace(/`(.*?)`/g, '<code>$1</code>');
  // Links: [text](url)
  parsed = parsed.replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  return parsed;
}

// Run the initializer on load
initChat();
