import React, { useState } from 'react';
import { Database, Send, Sparkles, HelpCircle, CornerDownRight, Tag } from 'lucide-react';
import { QAResponse } from '../types.js';

interface MemoryChatProps {
  onAskQuestion: (question: string) => Promise<QAResponse>;
}

export const MemoryChat: React.FC<MemoryChatProps> = ({ onAskQuestion }) => {
  const [inputQuestion, setInputQuestion] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [history, setHistory] = useState<QAResponse[]>([]);

  const sampleQuestions = [
    'Why was the last trade vetoed by Risk Control?',
    'What is our largest position exposure right now?',
    'Has anything like a single-order limit violation happened today?',
    'Summarize all trades executed during volatile market events.',
  ];

  const handleSend = async (qText?: string) => {
    const question = qText || inputQuestion;
    if (!question.trim() || isLoading) return;

    setIsLoading(true);
    try {
      const result = await onAskQuestion(question);
      setHistory((prev) => [result, ...prev]);
      if (!qText) setInputQuestion('');
    } catch (err) {
      console.error('Q&A submit error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-[#14161B] border border-white/5 rounded-lg p-4 flex flex-col space-y-3 shadow-xl font-sans">
      <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
        <div className="flex items-center space-x-2">
          <div className="bg-blue-500/10 p-1.5 rounded text-blue-400 border border-blue-500/20">
            <Database className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-xs font-bold text-slate-300 font-mono uppercase tracking-widest">Memory Agent Q&amp;A</h2>
            <p className="text-[10px] font-mono text-slate-500">Semantic Vector Store &amp; Audit Retrieval</p>
          </div>
        </div>
        <span className="text-[9px] font-mono bg-blue-500/10 text-blue-300 border border-blue-500/30 px-2 py-0.5 rounded flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-blue-400" /> Vector RAG
        </span>
      </div>

      {/* Suggested Questions Pills */}
      <div className="flex flex-wrap gap-1.5 pt-1">
        {sampleQuestions.map((sq, idx) => (
          <button
            key={idx}
            onClick={() => handleSend(sq)}
            disabled={isLoading}
            className="text-[10px] font-mono bg-black/40 hover:bg-black/70 text-slate-300 border border-white/5 hover:border-blue-500/30 px-2.5 py-1 rounded text-left transition-all flex items-center gap-1.5"
          >
            <HelpCircle className="w-3 h-3 text-blue-400 shrink-0" />
            <span className="truncate">{sq}</span>
          </button>
        ))}
      </div>

      {/* Chat Input Box */}
      <div className="flex items-center space-x-2 pt-1">
        <input
          type="text"
          value={inputQuestion}
          onChange={(e) => setInputQuestion(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder="Query desk history, veto records, or portfolio state..."
          className="flex-1 bg-black/50 border border-white/10 text-slate-200 text-xs rounded px-3 py-2 focus:outline-none focus:border-blue-500/50 font-mono placeholder:text-slate-600"
        />
        <button
          onClick={() => handleSend()}
          disabled={isLoading || !inputQuestion.trim()}
          className="bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white p-2.5 rounded transition-all font-mono text-xs flex items-center gap-1 font-bold shadow-[0_0_10px_rgba(37,99,235,0.3)]"
        >
          {isLoading ? <Sparkles className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </div>

      {/* Answers History */}
      <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1 pt-2">
        {history.length === 0 ? (
          <div className="text-center py-6 text-slate-500 font-mono text-xs">
            Type a query or click a suggested question above to query vector memory.
          </div>
        ) : (
          history.map((item, idx) => (
            <div key={`qa-${item.generatedAt || idx}-${idx}`} className="bg-black/40 border border-white/5 p-3 rounded space-y-2 font-mono text-xs">
              <div className="flex items-start space-x-2 text-blue-300 font-semibold border-b border-white/5 pb-2">
                <CornerDownRight className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <span>Q: "{item.question}"</span>
              </div>

              {/* Memory Answer */}
              <div className="text-slate-200 leading-relaxed pl-6 pt-1 whitespace-pre-wrap">{item.answer}</div>

              {/* Retrieved Memories Chips */}
              {item.retrievedMemories && item.retrievedMemories.length > 0 && (
                <div className="pl-6 pt-2 border-t border-white/5">
                  <span className="text-[9px] text-slate-500 uppercase tracking-wider block mb-1 font-bold flex items-center gap-1">
                    <Tag className="w-3 h-3 text-blue-400" /> Cited Vector Memory Records:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {item.retrievedMemories.map((rm, rIdx) => (
                      <span
                        key={`rm-${item.generatedAt || idx}-${rm.cycleNumber}-${rIdx}`}
                        className={`text-[9px] px-2 py-0.5 rounded border ${
                          rm.decision === 'VETOED'
                            ? 'bg-red-500/10 border-red-500/30 text-red-300'
                            : 'bg-green-500/10 border-green-500/30 text-green-300'
                        }`}
                        title={rm.summary}
                      >
                        Cycle #{rm.cycleNumber} ({rm.symbol}) - {rm.decision} [Score: {rm.score}]
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
