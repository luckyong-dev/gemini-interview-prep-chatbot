const form = document.getElementById('chat-form');
const input = document.getElementById('user-input');
const chatBox = document.getElementById('chat-box');

// Inject loading animation and markdown formatting styles dynamically
const style = document.createElement('style');
style.textContent = `
  .typing-loader {
    display: flex;
    align-items: center;
    gap: 5px;
    height: 18px;
    padding: 2px 0;
  }
  .typing-loader span {
    width: 8px;
    height: 8px;
    background-color: #6c757d;
    border-radius: 50%;
    display: inline-block;
    animation: typing-bounce 1.4s infinite ease-in-out both;
  }
  .typing-loader span:nth-child(1) {
    animation-delay: -0.32s;
  }
  .typing-loader span:nth-child(2) {
    animation-delay: -0.16s;
  }
  @keyframes typing-bounce {
    0%, 80%, 100% { 
      transform: scale(0);
    } 40% { 
      transform: scale(1.0);
    }
  }

  /* Markdown formatting inside chat messages */
  .message h1, .message h2, .message h3 {
    margin: 12px 0 6px 0;
    font-size: 1.1em;
    font-weight: bold;
    line-height: 1.3;
  }
  .message h1 { font-size: 1.3em; }
  .message h2 { font-size: 1.2em; }
  
  .message p {
    margin: 6px 0;
    line-height: 1.4;
  }
  
  .message ul, .message ol {
    margin: 6px 0;
    padding-left: 20px;
    line-height: 1.4;
  }
  
  .message li {
    margin: 4px 0;
  }
  
  .message a {
    color: #0d6efd;
    text-decoration: underline;
  }
  
  .message code {
    background-color: rgba(0, 0, 0, 0.05);
    padding: 2px 4px;
    border-radius: 4px;
    font-family: monospace;
    font-size: 0.9em;
  }
`;
document.head.appendChild(style);

// Keeps track of the history array to send to /api/chat
let conversationHistory = [];

form.addEventListener('submit', async function (e) {
  e.preventDefault();

  const userMessage = input.value.trim();
  if (!userMessage) return;

  // Add the user's message to the chat box
  appendMessage('user', userMessage);
  input.value = '';

  // Show a temporary "Thinking..." bot message with a loading animation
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
    thinkingMessageElement.textContent = 'Failed to get response from server.';
  }
});

function appendMessage(sender, content, isHTML = false) {
  // Create a wrapper div to clear floats properly for each message row
  const wrapper = document.createElement('div');
  wrapper.style.clear = 'both';
  wrapper.style.display = 'block';
  wrapper.style.width = '100%';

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

