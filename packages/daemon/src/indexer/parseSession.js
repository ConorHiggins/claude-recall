import { createReadStream } from 'fs';
import { createInterface } from 'readline';

export async function parseSessionFile(filePath) {
  const events = [];
  const rl = createInterface({ input: createReadStream(filePath), crlfDelay: Infinity });
  for await (const line of rl) {
    if (!line.trim()) continue;
    try { events.push(JSON.parse(line)); } catch { /* skip malformed lines */ }
  }
  return extractSession(events, filePath);
}

function extractCodeBlocks(text) {
  const blocks = [];
  const regex = /```(\w*)\n([\s\S]*?)```/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    blocks.push({ language: match[1] || 'text', content: match[2].trim() });
  }
  return blocks;
}

export function extractSession(events, filePath) {
  const session = {
    id: null,
    title: null,
    firstMessage: null,
    projectPath: null,
    cwd: null,
    gitBranch: null,
    startedAt: null,
    endedAt: null,
    userTurnCount: 0,
    toolCallCount: 0,
    status: 'completed',
    prLinks: [],
    codeSnippets: [],
    fileChanges: [],
    turns: [],
  };

  let turnIndex = 0;
  let lastUserText = null;

  for (const event of events) {
    // Session metadata
    if (!session.id && event.sessionId) session.id = event.sessionId;
    if (!session.cwd && event.cwd) session.cwd = event.cwd;
    if (!session.gitBranch && event.gitBranch) session.gitBranch = event.gitBranch;
    if (!session.startedAt && event.timestamp) session.startedAt = event.timestamp;
    if (event.timestamp) session.endedAt = event.timestamp;

    // Use cwd as project path — more reliable than parsing the directory name
    if (!session.projectPath && event.cwd) {
      session.projectPath = event.cwd;
    }

    // AI-generated title
    if (event.type === 'ai-title' && event.aiTitle) {
      session.title = event.aiTitle;
    }

    // PR links
    if (event.type === 'pr-link') {
      session.prLinks.push({
        prNumber: event.prNumber,
        prUrl: event.prUrl,
        prRepository: event.prRepository,
        createdAt: event.timestamp,
      });
    }

    // User turns
    if (event.type === 'user' && !event.isSidechain && event.message?.role === 'user') {
      const content = event.message.content;
      const text = typeof content === 'string' ? content
        : Array.isArray(content) ? content.filter(c => c.type === 'text').map(c => c.text).join(' ')
        : null;

      // Strip IDE/system injected XML context blocks before storing
      const cleanText = text
        ?.replace(/<[a-z_]+>[\s\S]*?<\/[a-z_]+>\s*/gi, '')
        .replace(/^\s*[\r\n]+/, '')
        .trim();
      if (cleanText && !cleanText.startsWith('[tool result]')) {
        session.userTurnCount++;
        if (!session.firstMessage) session.firstMessage = cleanText.slice(0, 200);
        lastUserText = cleanText;
        turnIndex++;
        session.turns.push({
          role: 'user',
          content: cleanText,
          timestamp: event.timestamp || null,
          turnIndex,
        });
      }
    }

    // Assistant turns — extract text, code snippets, tool calls
    if (event.type === 'assistant' && !event.isSidechain && event.message?.content) {
      const content = event.message.content;

      // Collect assistant text (excluding pure tool-call-only turns)
      const textParts = Array.isArray(content)
        ? content.filter(c => c.type === 'text').map(c => c.text).join('\n').trim()
        : typeof content === 'string' ? content.trim() : '';

      if (textParts) {
        session.turns.push({
          role: 'assistant',
          content: textParts,
          timestamp: event.timestamp || null,
          turnIndex,
        });
      }

      const blocks = Array.isArray(content)
        ? content.filter(c => c.type === 'text').flatMap(c => extractCodeBlocks(c.text))
        : [];

      for (const block of blocks) {
        session.codeSnippets.push({
          language: block.language,
          content: block.content,
          contextBefore: lastUserText?.slice(0, 300) || null,
          turnIndex,
        });
      }

      // Count tool calls
      if (Array.isArray(content)) {
        const toolCalls = content.filter(c => c.type === 'tool_use');
        session.toolCallCount += toolCalls.length;

        // Extract file changes from Edit/Write tool calls
        for (const call of toolCalls) {
          if (call.name === 'Edit' && call.input) {
            session.fileChanges.push({
              filePath: call.input.file_path,
              oldContent: call.input.old_string,
              newContent: call.input.new_string,
              turnIndex,
            });
          }
          if (call.name === 'Write' && call.input) {
            session.fileChanges.push({
              filePath: call.input.file_path,
              oldContent: null,
              newContent: call.input.content,
              turnIndex,
            });
          }
        }
      }
    }
  }

  if (session.startedAt && session.endedAt) {
    const ms = new Date(session.endedAt) - new Date(session.startedAt);
    session.durationSeconds = Math.round(ms / 1000);
  }

  return session;
}
