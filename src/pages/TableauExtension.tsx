import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Settings, Send, Loader2, Menu } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { ConversationSidebar } from '@/components/ConversationSidebar';
import { useConversations } from '@/hooks/useConversations';
import { useMessages, Message as DBMessage } from '@/hooks/useMessages';

declare global {
  interface Window {
    tableau: any;
  }
}

const TableauExtension = () => {
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [aiEnabled, setAiEnabled] = useState(false);
  const [tableauInitialized, setTableauInitialized] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chartCanvasRef = useRef<HTMLCanvasElement>(null);

  // Use conversation and message hooks
  const {
    conversations,
    isLoading: conversationsLoading,
    createConversation,
    deleteConversation,
  } = useConversations();

  const { messages, isLoading: messagesLoading, addMessage, setMessages } = useMessages(currentConversationId);

  // Convert DB messages to display format
  const displayMessages = messages.map((msg) => ({
    id: msg.id,
    role: msg.role,
    content: msg.content,
    timestamp: new Date(msg.timestamp),
  }));

  useEffect(() => {
    // Load OpenAI key from sessionStorage
    const storedKey = sessionStorage.getItem('openai_api_key');
    if (storedKey) {
      setApiKey(storedKey);
      setAiEnabled(true);
    }

    // Initialize Tableau Extension
    if (window.tableau) {
      window.tableau.extensions.initializeAsync().then(() => {
        setTableauInitialized(true);
        toast.success('Connected to Tableau Dashboard');
      }).catch((error: Error) => {
        console.error('Tableau initialization error:', error);
        toast.error('Failed to connect to Tableau');
      });
    } else {
      // For development without Tableau
      console.warn('Tableau Extensions API not available');
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Initialize with a new conversation if none exists
  useEffect(() => {
    if (!conversationsLoading && conversations.length === 0 && !currentConversationId) {
      handleNewConversation();
    } else if (!conversationsLoading && conversations.length > 0 && !currentConversationId) {
      setCurrentConversationId(conversations[0].id);
    }
  }, [conversationsLoading, conversations.length]);

  const handleNewConversation = async () => {
    const newConv = await createConversation('New Chat');
    if (newConv) {
      setCurrentConversationId(newConv.id);
      
      // Add welcome message to new conversation
      await addMessage('bot', 'Hello! I can help you explore your Tableau dashboard data. Ask me questions like:\n\n• "What is the total sales?"\n• "Show me average profit"\n• "How many records are there?"\n• "What\'s the maximum revenue?"\n\nI can only answer questions about the data in your dashboard. Let\'s get started!');
    }
  };

  const handleSelectConversation = (id: string) => {
    setCurrentConversationId(id);
  };

  const handleDeleteConversation = async (id: string) => {
    const success = await deleteConversation(id);
    if (success) {
      toast.success('Conversation deleted');
      if (currentConversationId === id) {
        if (conversations.length > 1) {
          const nextConv = conversations.find((c) => c.id !== id);
          setCurrentConversationId(nextConv?.id || null);
        } else {
          handleNewConversation();
        }
      }
    }
  };

  const validateInput = (input: string): { isValid: boolean; message?: string } => {
    // Check if empty or only whitespace
    if (!input.trim()) {
      return { isValid: false, message: 'Please enter a question.' };
    }

    // Check minimum length
    if (input.trim().length < 3) {
      return { isValid: false, message: 'Please enter a more detailed question.' };
    }

    // Check maximum length
    if (input.length > 500) {
      return { isValid: false, message: 'Question is too long. Please keep it under 500 characters.' };
    }

    return { isValid: true };
  };

  const isRelevantQuery = (query: string): boolean => {
    const lowerQuery = query.toLowerCase();
    
    // Data-related keywords
    const dataKeywords = [
      'what', 'how', 'show', 'display', 'get', 'find', 'calculate',
      'total', 'sum', 'average', 'avg', 'count', 'max', 'min', 'maximum', 'minimum',
      'sales', 'profit', 'revenue', 'data', 'records', 'rows',
      'by', 'per', 'for', 'in', 'chart', 'graph', 'table',
      'region', 'category', 'product', 'customer', 'date', 'time'
    ];

    // Check if query contains at least one data-related keyword
    return dataKeywords.some(keyword => lowerQuery.includes(keyword));
  };

  const parseQuery = (query: string) => {
    const lowerQuery = query.toLowerCase();
    
    // Extract intent
    let intent = 'summary';
    if (lowerQuery.includes('show') || lowerQuery.includes('chart') || lowerQuery.includes('graph') || lowerQuery.includes('display')) {
      intent = 'chart';
    } else if (lowerQuery.includes('what is') || lowerQuery.includes('how many') || lowerQuery.includes('total') || lowerQuery.includes('get')) {
      intent = 'summary';
    }

    // Extract aggregation
    let aggregation = 'sum';
    if (lowerQuery.includes('average') || lowerQuery.includes('avg')) {
      aggregation = 'avg';
    } else if (lowerQuery.includes('minimum') || lowerQuery.includes('min')) {
      aggregation = 'min';
    } else if (lowerQuery.includes('maximum') || lowerQuery.includes('max')) {
      aggregation = 'max';
    } else if (lowerQuery.includes('count') || lowerQuery.includes('how many')) {
      aggregation = 'count';
    }

    return { intent, aggregation, originalQuery: query, isRelevant: isRelevantQuery(query) };
  };

  const getTableauData = async () => {
  if (!window.tableau || !tableauInitialized) {
    console.warn('Tableau not initialized yet');
    return { sheetName: null, dimensions: [], measures: [], data: [] };
  }

  try {
    const dashboard = window.tableau.extensions.dashboardContent.dashboard;
    const worksheets = dashboard.worksheets;

    if (!worksheets || worksheets.length === 0) {
      console.warn('No worksheets found on this dashboard');
      return { sheetName: null, dimensions: [], measures: [], data: [] };
    }

    // Try each worksheet until we find one with data
    for (const sheet of worksheets) {
      try {
        const summaryData = await sheet.getSummaryDataAsync({
          ignoreSelection: true,
          maxRows: 10000,
        });

        const columns = summaryData.columns;
        const dataRows = summaryData.data;

        if (!dataRows || dataRows.length === 0) {
          console.log(`Worksheet "${sheet.name}" has 0 rows, skipping`);
          continue;
        }

        const dimensions = columns
          .filter((col: any) => col.dataType === 'string' || col.role === 'dimension')
          .map((col: any) => col.fieldName);

        const measures = columns
          .filter((col: any) =>
            col.dataType === 'float' ||
            col.dataType === 'int' ||
            col.role === 'measure'
          )
          .map((col: any) => col.fieldName);

        const data = dataRows.map((row: any) => {
          const rowData: any = {};
          columns.forEach((col: any, idx: number) => {
            rowData[col.fieldName] = row[idx].value;
          });
          return rowData;
        });

        console.log(
          `Using worksheet "${sheet.name}" with ${data.length} rows, ` +
          `${dimensions.length} dimensions, ${measures.length} measures`
        );

        return {
          sheetName: sheet.name,
          dimensions,
          measures,
          data,
        };
      } catch (innerErr) {
        console.error('Error reading worksheet', sheet.name, innerErr);
      }
    }

    console.warn('No worksheet with data found');
    return { sheetName: null, dimensions: [], measures: [], data: [] };

  } catch (error) {
    console.error('Error fetching Tableau data:', error);
    return { sheetName: null, dimensions: [], measures: [], data: [] };
  }
};


  const streamAIResponse = async (messages: Array<{ role: string; content: string }>, tableauData: any) => {
    const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat`;
    
    const resp = await fetch(CHAT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
      },
      body: JSON.stringify({ messages, tableauData }),
    });

    if (!resp.ok) {
      if (resp.status === 429) {
        throw new Error('Rate limits exceeded, please try again later.');
      }
      if (resp.status === 402) {
        throw new Error('AI usage limit reached. Please check your workspace credits.');
      }
      throw new Error('Failed to start AI stream');
    }

    if (!resp.body) throw new Error('No response body');

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let textBuffer = '';
    let streamDone = false;
    let fullResponse = '';

    while (!streamDone) {
      const { done, value } = await reader.read();
      if (done) break;
      textBuffer += decoder.decode(value, { stream: true });

      let newlineIndex: number;
      while ((newlineIndex = textBuffer.indexOf('\n')) !== -1) {
        let line = textBuffer.slice(0, newlineIndex);
        textBuffer = textBuffer.slice(newlineIndex + 1);

        if (line.endsWith('\r')) line = line.slice(0, -1);
        if (line.startsWith(':') || line.trim() === '') continue;
        if (!line.startsWith('data: ')) continue;

        const jsonStr = line.slice(6).trim();
        if (jsonStr === '[DONE]') {
          streamDone = true;
          break;
        }

        try {
          const parsed = JSON.parse(jsonStr);
          const content = parsed.choices?.[0]?.delta?.content as string | undefined;
          if (content) {
            fullResponse += content;
            // Update the last message in real-time
            setMessages((prev) => {
              const msgs = [...prev];
              if (msgs.length > 0 && msgs[msgs.length - 1].role === 'bot') {
                msgs[msgs.length - 1] = {
                  ...msgs[msgs.length - 1],
                  content: fullResponse,
                };
              } else {
                msgs.push({
                  id: crypto.randomUUID(),
                  conversation_id: currentConversationId!,
                  role: 'bot',
                  content: fullResponse,
                  timestamp: new Date().toISOString(),
                });
              }
              return msgs;
            });
          }
        } catch {
          textBuffer = line + '\n' + textBuffer;
          break;
        }
      }
    }

    // Final flush
    if (textBuffer.trim()) {
      for (let raw of textBuffer.split('\n')) {
        if (!raw) continue;
        if (raw.endsWith('\r')) raw = raw.slice(0, -1);
        if (raw.startsWith(':') || raw.trim() === '') continue;
        if (!raw.startsWith('data: ')) continue;
        const jsonStr = raw.slice(6).trim();
        if (jsonStr === '[DONE]') continue;
        try {
          const parsed = JSON.parse(jsonStr);
          const content = parsed.choices?.[0]?.delta?.content as string | undefined;
          if (content) {
            fullResponse += content;
          }
        } catch { /* ignore */ }
      }
    }

    return fullResponse;
  };

  const callOpenAI = async (prompt: string) => {
    if (!apiKey) {
      throw new Error('OpenAI API key not configured');
    }

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'You are a helpful data analyst assistant. Provide concise, clear insights about the data provided.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        max_tokens: 500,
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.statusText}`);
    }

    const result = await response.json();
    return result.choices[0].message.content;
  };

  const processQuery = async (query: string) => {
    const parsed = parseQuery(query);
    const tableauData = await getTableauData();

    if (tableauData.data.length === 0) {
      return 'I apologize, but I couldn\'t find any data in your dashboard at the moment. Could you please make sure your worksheets have loaded with data? I\'ll be ready to help once the data is available!';
    }

    // Check if query seems irrelevant to data analysis
    if (!parsed.isRelevant && !aiEnabled) {
      return `I apologize, but I'm specifically designed to help you explore and analyze your Tableau dashboard data. I wish I could help with other topics, but that's beyond my capabilities. 

Please feel free to ask me questions about your data, such as:
• "What is the total sales?"
• "Show me average profit"
• "How many records are there?"

${tableauData.dimensions.length > 0 ? `I can analyze dimensions like: ${tableauData.dimensions.slice(0, 3).join(', ')}${tableauData.dimensions.length > 3 ? '...' : ''}` : ''}
${tableauData.measures.length > 0 ? `I can calculate measures like: ${tableauData.measures.slice(0, 3).join(', ')}${tableauData.measures.length > 3 ? '...' : ''}` : ''}`;
    }

    // If AI is enabled, use OpenAI
    if (aiEnabled && apiKey) {
      try {
        const dataContext = `Available dimensions: ${tableauData.dimensions.join(', ')}
Available measures: ${tableauData.measures.join(', ')}
Sample data (first 5 rows): ${JSON.stringify(tableauData.data.slice(0, 5))}`;

        const prompt = `User question: "${query}"
        
Dashboard data context:
${dataContext}

If the question is relevant to the data, provide a clear answer. If the question is irrelevant (like greetings, jokes, or off-topic questions), politely apologize and explain that you're specifically designed to analyze Tableau dashboard data, then redirect them with example questions they could ask about their available data.`;

        const aiResponse = await callOpenAI(prompt);
        return aiResponse;
      } catch (error: any) {
        console.error('AI processing error:', error);
        
        if (error.message?.includes('401') || error.message?.includes('API key')) {
          toast.error('Invalid API key. Please check your settings.');
          return 'I apologize, but there seems to be an issue with your OpenAI API key. Could you please check and update it in Settings? In the meantime, I can still help you using my basic analysis capabilities!';
        }
        
        toast.error('AI processing failed, using rule-based response');
        // Fall through to rule-based logic
      }
    }

    // Rule-based logic
    if (tableauData.measures.length > 0) {
      const measureName = tableauData.measures[0];
      const values = tableauData.data.map((row: any) => parseFloat(row[measureName]) || 0).filter(v => !isNaN(v));
      
      if (values.length === 0) {
        return `I found the field "${measureName}" but I'm having trouble reading numeric values from it. Would you mind trying a different measure or checking if the data has loaded correctly?`;
      }
      
      let result = 0;
      switch (parsed.aggregation) {
        case 'sum':
          result = values.reduce((a, b) => a + b, 0);
          break;
        case 'avg':
          result = values.reduce((a, b) => a + b, 0) / values.length;
          break;
        case 'min':
          result = Math.min(...values);
          break;
        case 'max':
          result = Math.max(...values);
          break;
        case 'count':
          result = values.length;
          break;
      }

      return `The ${parsed.aggregation} of ${measureName} is ${result.toFixed(2)}. The dataset contains ${tableauData.data.length} records.`;
    }

    return `I can see your dashboard has data, but I'd love to help you better with a bit more detail. Here are some things you could ask me about:
    
${tableauData.dimensions.length > 0 ? `• ${tableauData.dimensions.slice(0, 3).join(', ')}${tableauData.dimensions.length > 3 ? ' and more!' : ''}` : ''}
${tableauData.measures.length > 0 ? `• ${tableauData.measures.slice(0, 3).join(', ')}${tableauData.measures.length > 3 ? ' and more!' : ''}` : ''}

For example, you could ask: "What is the total ${tableauData.measures[0] || 'value'}?"`;
  };

  const handleSend = async () => {
    if (!input.trim() || !currentConversationId) return;

    // Validate input
    const validation = validateInput(input);
    if (!validation.isValid) {
      toast.error(validation.message || 'Invalid input');
      return;
    }

    const userQuery = input.trim();
    setInput('');
    setIsLoading(true);

    try {
      // Save user message
      await addMessage('user', userQuery);
      
      // Get Tableau data
      const tableauData = await getTableauData();
      
      // Build conversation history for AI
      const conversationMessages = messages.map(msg => ({
        role: msg.role === 'bot' ? 'assistant' : msg.role,
        content: msg.content,
      }));
      
      // Add current user message
      conversationMessages.push({ role: 'user', content: userQuery });
      
      // Stream AI response
      const response = await streamAIResponse(conversationMessages, tableauData);
      
      // Save the complete bot response to database
      await addMessage('bot', response);
    } catch (error: any) {
      console.error('Query processing error:', error);
      const errorMessage = error.message || 'Oh dear, I ran into a little problem while processing your question. Would you mind trying to rephrase it or asking something else about your dashboard data? I\'m here to help!';
      await addMessage('bot', errorMessage);
      toast.error('Failed to process query');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveSettings = () => {
    if (apiKey) {
      sessionStorage.setItem('openai_api_key', apiKey);
      setAiEnabled(true);
      toast.success('AI mode enabled');
    } else {
      sessionStorage.removeItem('openai_api_key');
      setAiEnabled(false);
      toast.info('AI mode disabled');
    }
    setShowSettings(false);
  };

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <ConversationSidebar
          conversations={conversations}
          currentConversationId={currentConversationId}
          onSelectConversation={handleSelectConversation}
          onNewConversation={handleNewConversation}
          onDeleteConversation={handleDeleteConversation}
        />
        
        <div className="flex-1 bg-gradient-to-br from-background via-card to-background p-4">
          <Card className="h-[100vh] flex flex-col shadow-2xl border-border/50 backdrop-blur-sm bg-card/95">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-border/50 bg-gradient-to-r from-primary/10 to-accent/10">
              <div className="flex items-center gap-2">
                <SidebarTrigger className="hover:bg-primary/10" />
                <div>
                  <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                    Tableau Dashboard Chatbot
                  </h1>
                  <p className="text-sm text-muted-foreground">
                    {aiEnabled ? '🤖 AI Mode Active' : '📊 Rule-Based Mode'}
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setShowSettings(true)}
                className="hover:bg-primary/10 transition-all"
              >
                <Settings className="h-5 w-5" />
              </Button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {displayMessages.map((message) => (
            <div
                key={message.id}
                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'} animate-in slide-in-from-bottom-2`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                    message.role === 'user'
                      ? 'bg-gradient-to-br from-primary to-primary/80 text-primary-foreground shadow-lg'
                      : 'bg-secondary text-secondary-foreground border border-border/50'
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                  <span className="text-xs opacity-70 mt-1 block">
                    {message.timestamp.toLocaleTimeString()}
                  </span>
                </div>
              </div>
              ))}
              {isLoading && (
                <div className="flex justify-start animate-in slide-in-from-bottom-2">
                  <div className="bg-secondary text-secondary-foreground rounded-2xl px-4 py-3 border border-border/50">
                    <Loader2 className="h-5 w-5 animate-spin" />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="p-4 border-t border-border/50 bg-card/50 backdrop-blur-sm">
              <div className="flex gap-2">
                <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                  placeholder="Ask about your dashboard data..."
                  className="flex-1 bg-background/50 border-border/50 focus:border-primary transition-all"
                  disabled={isLoading}
                />
                <Button
                  onClick={handleSend}
                  disabled={isLoading || !input.trim()}
                  className="bg-gradient-to-r from-primary to-accent hover:opacity-90 transition-all shadow-lg"
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </Card>
        </div>

        {/* Settings Dialog */}
        <Dialog open={showSettings} onOpenChange={setShowSettings}>
          <DialogContent className="bg-card border-border/50">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold">Settings</DialogTitle>
              <DialogDescription>
                Configure AI mode with your OpenAI API key (optional)
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-2 block">OpenAI API Key</label>
                <Input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="sk-..."
                  className="bg-background/50 border-border/50"
                />
                <p className="text-xs text-muted-foreground mt-2">
                  If skipped, chatbot works with rule-based logic only.
                </p>
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setShowSettings(false)}>
                  Cancel
                </Button>
                <Button onClick={handleSaveSettings} className="bg-gradient-to-r from-primary to-accent">
                  Save Settings
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Hidden canvas for Chart.js */}
        <canvas ref={chartCanvasRef} className="hidden" />
      </div>
    </SidebarProvider>
  );
};

export default TableauExtension;
