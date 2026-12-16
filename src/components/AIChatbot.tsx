import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Bot, X, Send } from 'lucide-react';
import { streamAssistantViaApi, askAssistantViaApi } from '../services/apiClient';
import { RentMateLogo } from './RentMateLogo';

interface ChatMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  timestamp: string;
  isStreaming?: boolean;
}

interface AIChatbotProps {
  isOpen: boolean;
  onClose: () => void;
  initialQuery?: string;
}

export const AIChatbot: React.FC<AIChatbotProps> = ({
  isOpen,
  onClose,
  initialQuery,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'm-1',
      sender: 'ai',
      text: "Salam! I'm the RentMate Pakistan Assistant. Need help choosing equipment in Karachi, Lahore, or Islamabad, or understanding our Rs. 200,000 escrow protection?",
      timestamp: 'Just now',
    },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const lastInitialQueryRef = useRef<string>('');
  const messagesRef = useRef<ChatMessage[]>(messages);
  messagesRef.current = messages;

  const scrollToBottom = useCallback(() => {
    const el = messagesContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, isStreaming, scrollToBottom]);

  useEffect(() => {
    if (isOpen) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [isOpen]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const quickQuestions = [
    'How does security deposit escrow work in Pakistan?',
    'What camera is best for wedding shoots in Karachi or Lahore?',
    'Recommend camping gear for Hunza or Skardu trip.',
    'What documents are needed for physical handoff?',
  ];

  const handleUserSubmit = useCallback(async (queryText: string) => {
    const trimmed = queryText.trim();
    if (!trimmed) return;

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const nowTs = Date.now();
    const userMsg: ChatMessage = {
      id: `u-${nowTs}`,
      sender: 'user',
      text: trimmed,
      timestamp: 'Just now',
    };
    const aiMsgId = `ai-${nowTs + 1}`;
    const placeholderAiMsg: ChatMessage = {
      id: aiMsgId,
      sender: 'ai',
      text: '',
      timestamp: 'Just now',
      isStreaming: true,
    };

    const historySnapshot = messagesRef.current
      .filter((m) => m.text.trim().length > 0 && !m.isStreaming)
      .slice(-4)
      .map((m) => ({ sender: m.sender, text: m.text }));

    setMessages((prev) => [...prev, userMsg, placeholderAiMsg]);
    setInputValue('');
    setIsStreaming(true);

    // 60fps smooth character reveal buffer so burst chunks glide cleanly across frames
    let targetText = '';
    let displayedLength = 0;
    let streamDone = false;
    let rafId = 0;

    const stopRaf = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const startSmoothDrain = () => {
      if (rafId) return;
      const step = () => {
        if (controller.signal.aborted) {
          rafId = 0;
          return;
        }
        const remaining = targetText.length - displayedLength;
        if (remaining > 0) {
          const stepSize = Math.max(2, Math.ceil(remaining / 5));
          displayedLength = Math.min(targetText.length, displayedLength + stepSize);
          const slice = targetText.slice(0, displayedLength);
          setMessages((prev) =>
            prev.map((m) => (m.id === aiMsgId ? { ...m, text: slice } : m))
          );
        }

        if (displayedLength < targetText.length || !streamDone) {
          rafId = requestAnimationFrame(step);
        } else {
          rafId = 0;
          setMessages((prev) =>
            prev.map((m) => (m.id === aiMsgId ? { ...m, isStreaming: false } : m))
          );
        }
      };
      rafId = requestAnimationFrame(step);
    };

    let receivedAnyChunk = false;
    try {
      await streamAssistantViaApi(trimmed, {
        history: historySnapshot,
        signal: controller.signal,
        onDelta: (chunk) => {
          receivedAnyChunk = true;
          targetText += chunk;
          startSmoothDrain();
        },
      });

      streamDone = true;
      if (displayedLength >= targetText.length) {
        stopRaf();
        setMessages((prev) =>
          prev.map((m) => (m.id === aiMsgId ? { ...m, isStreaming: false } : m))
        );
      } else {
        startSmoothDrain();
      }
    } catch (err: any) {
      stopRaf();
      if (err?.name === 'AbortError') {
        setMessages((prev) =>
          prev
            .filter((m) => m.id !== aiMsgId || m.text.trim().length > 0)
            .map((m) => (m.id === aiMsgId ? { ...m, isStreaming: false } : m))
        );
        return;
      }

      if (!receivedAnyChunk) {
        try {
          const { reply } = await askAssistantViaApi(trimmed, historySnapshot);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === aiMsgId ? { ...m, text: reply, isStreaming: false } : m
            )
          );
          return;
        } catch (fallbackErr: any) {
          const errorMessage =
            fallbackErr?.message || err?.message || 'Unable to reach RentMate Assistant right now.';
          setMessages((prev) =>
            prev.map((m) =>
              m.id === aiMsgId
                ? { ...m, text: `Sorry, something went wrong: ${errorMessage}`, isStreaming: false }
                : m
            )
          );
          return;
        }
      }

      setMessages((prev) =>
        prev.map((m) => (m.id === aiMsgId ? { ...m, text: targetText, isStreaming: false } : m))
      );
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        setIsStreaming(false);
      }
    }
  }, []);

  useEffect(() => {
    if (isOpen && initialQuery && initialQuery !== lastInitialQueryRef.current) {
      lastInitialQueryRef.current = initialQuery;
      handleUserSubmit(initialQuery);
    }
    if (!initialQuery) {
      lastInitialQueryRef.current = '';
    }
  }, [initialQuery, isOpen, handleUserSubmit]);

  if (!isOpen) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 w-96 max-w-[calc(100vw-2.5rem)] h-[540px] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-5 duration-200">
      {/* Header with Dark Navy color */}
      <div className="px-4 py-3 bg-[#08101E] text-white flex items-center justify-between border-t-2 border-sky-400">
        <div className="flex items-center gap-2">
          <RentMateLogo size={28} />
          <div>
            <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
              <span>RentMate Pakistan Assistant</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            </h3>
            <p className="text-[10px] text-slate-300">Rental Advisor (PKR & Local Gear)</p>
          </div>
        </div>

        <button
          onClick={onClose}
          className="p-1 text-slate-400 hover:text-white rounded-lg transition-colors"
          aria-label="Close chat"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Messages */}
      <div
        ref={messagesContainerRef}
        className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50 text-xs"
      >
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex gap-2 ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {m.sender === 'ai' && (
              <div className="w-6 h-6 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center shrink-0 mt-0.5">
                <Bot className="w-3.5 h-3.5" />
              </div>
            )}

            <div
              className={`max-w-[80%] rounded-xl p-3 leading-relaxed ${
                m.sender === 'user'
                  ? 'bg-[#08101E] text-white rounded-tr-none'
                  : 'bg-white text-slate-800 border border-slate-200 shadow-xs rounded-tl-none'
              }`}
            >
              {m.isStreaming && !m.text ? (
                <div className="flex items-center gap-1 py-1 text-slate-400" aria-label="Thinking">
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-bounce [animation-delay:-0.2s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-bounce [animation-delay:-0.1s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-bounce" />
                </div>
              ) : (
                <p className="whitespace-pre-wrap">
                  {m.text}
                  {m.isStreaming && (
                    <span className="inline-block w-1.5 h-3.5 ml-0.5 align-middle bg-sky-500 animate-pulse" />
                  )}
                </p>
              )}
              <span className="block text-[9px] mt-1 text-slate-400">
                {m.timestamp}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Quick Prompts */}
      <div className="p-2 bg-white border-t border-slate-100 overflow-x-auto flex gap-1.5 no-scrollbar">
        {quickQuestions.map((q, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => handleUserSubmit(q)}
            className="whitespace-nowrap px-2.5 py-1 text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md transition-colors shrink-0"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Input */}
      <div className="p-3 bg-white border-t border-slate-200">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleUserSubmit(inputValue);
          }}
          className="flex items-center gap-2"
        >
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Ask about rental gear in Pakistan..."
            className="flex-1 bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
          <button
            type="submit"
            disabled={!inputValue.trim()}
            className="p-2 bg-[#08101E] hover:bg-slate-800 text-white rounded-lg transition-colors disabled:opacity-40"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
};
