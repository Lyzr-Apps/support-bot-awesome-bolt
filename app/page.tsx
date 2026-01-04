'use client'

import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { MessageCircle, X, Minus, Send, Loader2, Phone, AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

// ============================================================================
// TYPES
// ============================================================================

interface Message {
  id: string
  type: 'user' | 'agent'
  content: string
  timestamp: Date
  source?: string
}

interface ChatState {
  isOpen: boolean
  messages: Message[]
  isLoading: boolean
  error?: string
}

// ============================================================================
// CONSTANTS
// ============================================================================

const AGENT_ID = '695a1df2457887dd859f9e71'
const RAG_ID = '695a1dedbb92cd00acf84583'

const QUICK_REPLIES = [
  "What's your return policy?",
  'How do I track my order?',
  'Do you offer customer support?',
  'What payment methods do you accept?',
]

// ============================================================================
// COMPONENTS
// ============================================================================

function ChatBubble({ message }: { message: Message }) {
  const isAgent = message.type === 'agent'

  return (
    <div
      className={cn(
        'flex gap-3 animate-in fade-in duration-300',
        isAgent ? 'flex-row' : 'flex-row-reverse'
      )}
    >
      {isAgent && (
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
          <MessageCircle className="w-4 h-4 text-blue-600" />
        </div>
      )}

      <div
        className={cn(
          'max-w-xs lg:max-w-md px-4 py-2 rounded-lg',
          isAgent
            ? 'bg-gray-100 text-gray-900 rounded-bl-none'
            : 'bg-blue-600 text-white rounded-br-none'
        )}
      >
        <p className="text-sm leading-relaxed">{message.content}</p>

        {isAgent && message.source && (
          <div className="mt-2 pt-2 border-t border-gray-200">
            <p className="text-xs text-gray-600">
              <span className="font-semibold">Source:</span> {message.source}
            </p>
          </div>
        )}

        <p
          className={cn(
            'text-xs mt-1',
            isAgent ? 'text-gray-500' : 'text-blue-100'
          )}
        >
          {message.timestamp.toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </p>
      </div>
    </div>
  )
}

function TypingIndicator() {
  return (
    <div className="flex gap-3">
      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
        <MessageCircle className="w-4 h-4 text-blue-600" />
      </div>
      <div className="bg-gray-100 rounded-lg rounded-bl-none px-4 py-3 flex gap-1">
        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" />
        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-100" />
        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-200" />
      </div>
    </div>
  )
}

function ChatWidget() {
  const [chatState, setChatState] = useState<ChatState>({
    isOpen: false,
    messages: [],
    isLoading: false,
  })

  const [inputValue, setInputValue] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatState.messages, chatState.isLoading])

  // Auto-focus input when chat opens
  useEffect(() => {
    if (chatState.isOpen && inputRef.current) {
      inputRef.current.focus()
    }
  }, [chatState.isOpen])

  // Send message handler
  const handleSendMessage = async (messageText?: string) => {
    const textToSend = messageText || inputValue.trim()

    if (!textToSend || chatState.isLoading) return

    // Add user message to chat
    const userMessage: Message = {
      id: `msg-${Date.now()}`,
      type: 'user',
      content: textToSend,
      timestamp: new Date(),
    }

    setChatState((prev) => ({
      ...prev,
      messages: [...prev.messages, userMessage],
      isLoading: true,
      error: undefined,
    }))

    setInputValue('')

    // Send to agent API
    try {
      const response = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agent_id: AGENT_ID,
          message: textToSend,
          rag_id: RAG_ID,
          session_id: 'chat-session',
          user_id: 'user-support',
        }),
      })

      const data = await response.json()

      if (data.success) {
        let agentContent = ''
        let source = ''

        // Handle both structured and plain text responses
        if (data.response && typeof data.response === 'object') {
          agentContent =
            data.response.message ||
            data.response.result ||
            data.response.response ||
            JSON.stringify(data.response)

          if (data.response.source) {
            source = data.response.source
          }
        } else if (data.raw_response) {
          agentContent = data.raw_response
        }

        const agentMessage: Message = {
          id: `msg-${Date.now()}`,
          type: 'agent',
          content: agentContent,
          timestamp: new Date(),
          source,
        }

        setChatState((prev) => ({
          ...prev,
          messages: [...prev.messages, agentMessage],
          isLoading: false,
        }))
      } else {
        setChatState((prev) => ({
          ...prev,
          isLoading: false,
          error: data.error || 'Failed to get response',
        }))
      }
    } catch (error) {
      setChatState((prev) => ({
        ...prev,
        isLoading: false,
        error: 'Network error. Please try again.',
      }))
    }
  }

  // Open chat and show welcome message
  const handleOpenChat = () => {
    setChatState((prev) => {
      if (!prev.isOpen && prev.messages.length === 0) {
        // First time opening - add welcome message
        return {
          ...prev,
          isOpen: true,
          messages: [
            {
              id: 'welcome',
              type: 'agent',
              content:
                "Hi there! I'm here to help. Ask me anything about our products and services.",
              timestamp: new Date(),
            },
          ],
        }
      }
      return { ...prev, isOpen: true }
    })
  }

  const handleQuickReply = (question: string) => {
    handleSendMessage(question)
  }

  const handleClose = () => {
    setChatState((prev) => ({ ...prev, isOpen: false }))
  }

  const handleMinimize = () => {
    setChatState((prev) => ({ ...prev, isOpen: false }))
  }

  const handleClearHistory = () => {
    setChatState((prev) => ({
      ...prev,
      messages: [
        {
          id: 'welcome',
          type: 'agent',
          content:
            "Hi there! I'm here to help. Ask me anything about our products and services.",
          timestamp: new Date(),
        },
      ],
    }))
  }

  // Collapsed widget
  if (!chatState.isOpen) {
    return (
      <div className="fixed bottom-6 right-6 z-50">
        <button
          onClick={handleOpenChat}
          className="relative w-14 h-14 bg-blue-600 hover:bg-blue-700 text-white rounded-full shadow-lg flex items-center justify-center transition-all duration-300 hover:scale-110 group"
          aria-label="Open chat"
        >
          <MessageCircle className="w-6 h-6" />

          {/* Pulse animation */}
          <span className="absolute inset-0 rounded-full bg-blue-600 animate-pulse" />

          {/* Tooltip */}
          <div className="absolute bottom-full right-0 mb-3 px-3 py-2 bg-gray-900 text-white text-sm rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
            Chat with us
          </div>
        </button>
      </div>
    )
  }

  // Expanded chat window
  return (
    <div className="fixed bottom-6 right-6 z-50 w-full max-w-sm">
      <Card className="h-screen max-h-[600px] flex flex-col shadow-2xl rounded-2xl overflow-hidden">
        {/* Header */}
        <CardHeader className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-4 py-3 flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-5 h-5" />
              <div>
                <h2 className="font-bold text-sm">Support</h2>
                <p className="text-xs text-blue-100">We're here to help</p>
              </div>
            </div>

            <div className="flex gap-1">
              <button
                onClick={handleMinimize}
                className="p-1 hover:bg-blue-500 rounded transition-colors"
                aria-label="Minimize"
              >
                <Minus className="w-4 h-4" />
              </button>

              <button
                onClick={handleClose}
                className="p-1 hover:bg-blue-500 rounded transition-colors"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </CardHeader>

        {/* Messages Area */}
        <ScrollArea className="flex-1 p-4">
          <div className="space-y-4 pr-4">
            {chatState.messages.length === 1 &&
              chatState.messages[0].id === 'welcome' && (
                <>
                  <ChatBubble message={chatState.messages[0]} />

                  {/* Quick Reply Chips */}
                  <div className="space-y-2">
                    <p className="text-xs text-gray-600 font-semibold mb-2">
                      Quick questions:
                    </p>
                    {QUICK_REPLIES.map((reply, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleQuickReply(reply)}
                        disabled={chatState.isLoading}
                        className="w-full text-left px-3 py-2 rounded-lg border border-blue-200 text-sm text-blue-700 hover:bg-blue-50 transition-colors disabled:opacity-50"
                      >
                        {reply}
                      </button>
                    ))}
                  </div>
                </>
              )}

            {chatState.messages.length > 1 &&
              chatState.messages.map((msg) => (
                <ChatBubble key={msg.id} message={msg} />
              ))}

            {chatState.isLoading && <TypingIndicator />}

            {chatState.error && (
              <div className="flex gap-2 p-3 rounded-lg bg-red-50 text-red-700 text-sm">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <p>{chatState.error}</p>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        {/* Separator */}
        <Separator />

        {/* Input Area */}
        <div className="p-4 flex-shrink-0 space-y-3">
          {chatState.messages.length > 1 && (
            <button
              onClick={handleClearHistory}
              className="w-full text-xs text-gray-500 hover:text-gray-700 hover:underline transition-colors"
            >
              Clear conversation
            </button>
          )}

          {/* Quick escalation button */}
          <button
            disabled={chatState.isLoading}
            className="w-full py-2 px-3 border border-orange-300 rounded-lg text-orange-700 hover:bg-orange-50 text-sm font-medium transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <Phone className="w-4 h-4" />
            Talk to human
          </button>

          {/* Input field */}
          <div className="flex gap-2">
            <Textarea
              ref={inputRef}
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value)
                // Auto-resize textarea
                e.target.style.height = 'auto'
                e.target.style.height = Math.min(e.target.scrollHeight, 100) + 'px'
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  handleSendMessage()
                }
              }}
              placeholder="Type your message... (max 500 chars)"
              maxLength={500}
              disabled={chatState.isLoading}
              className="flex-1 resize-none min-h-[40px] max-h-[100px]"
              rows={1}
            />

            <Button
              onClick={() => handleSendMessage()}
              disabled={!inputValue.trim() || chatState.isLoading}
              size="sm"
              className="bg-blue-600 hover:bg-blue-700 text-white flex-shrink-0 h-[40px] px-3"
            >
              {chatState.isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </Button>
          </div>

          <p className="text-xs text-gray-500 text-center">
            {inputValue.length}/500
          </p>
        </div>
      </Card>
    </div>
  )
}

// ============================================================================
// MAIN PAGE
// ============================================================================

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Hero Section */}
      <div className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white py-20 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <div className="flex items-center justify-center gap-3 mb-4">
            <MessageCircle className="w-10 h-10" />
            <h1 className="text-4xl md:text-5xl font-bold">Support Portal</h1>
          </div>
          <p className="text-lg text-blue-100 mb-8">
            Chat with our AI-powered support team. We're available 24/7 to help you.
          </p>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto px-4 py-12">
        {/* Features Grid */}
        <div className="grid md:grid-cols-3 gap-6 mb-12">
          {/* Feature 1 */}
          <Card className="hover:shadow-lg transition-shadow">
            <CardHeader className="pb-3">
              <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center mb-3">
                <MessageCircle className="w-6 h-6 text-blue-600" />
              </div>
              <h3 className="font-bold text-lg">Instant Responses</h3>
            </CardHeader>
            <CardContent>
              <p className="text-gray-600 text-sm">
                Get answers immediately from our AI-powered support system trained on your knowledge base.
              </p>
            </CardContent>
          </Card>

          {/* Feature 2 */}
          <Card className="hover:shadow-lg transition-shadow">
            <CardHeader className="pb-3">
              <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center mb-3">
                <Phone className="w-6 h-6 text-green-600" />
              </div>
              <h3 className="font-bold text-lg">Human Support</h3>
            </CardHeader>
            <CardContent>
              <p className="text-gray-600 text-sm">
                Escalate to a human agent anytime for complex issues that need personal attention.
              </p>
            </CardContent>
          </Card>

          {/* Feature 3 */}
          <Card className="hover:shadow-lg transition-shadow">
            <CardHeader className="pb-3">
              <div className="w-10 h-10 rounded-lg bg-purple-100 flex items-center justify-center mb-3">
                <Loader2 className="w-6 h-6 text-purple-600" />
              </div>
              <h3 className="font-bold text-lg">Available 24/7</h3>
            </CardHeader>
            <CardContent>
              <p className="text-gray-600 text-sm">
                Your support assistant is always ready to help, day or night.
              </p>
            </CardContent>
          </Card>
        </div>

        {/* FAQ Section */}
        <Card>
          <CardHeader>
            <h2 className="text-2xl font-bold">Common Questions</h2>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <h3 className="font-semibold text-gray-900 mb-2">
                  How can I get started?
                </h3>
                <p className="text-gray-600 text-sm">
                  Click the chat button in the bottom-right corner to start a conversation with our support team.
                </p>
              </div>

              <Separator />

              <div>
                <h3 className="font-semibold text-gray-900 mb-2">
                  What kind of questions can I ask?
                </h3>
                <p className="text-gray-600 text-sm">
                  Our AI is trained on our knowledge base and can answer questions about our products, services, policies, and more.
                </p>
              </div>

              <Separator />

              <div>
                <h3 className="font-semibold text-gray-900 mb-2">
                  Can I talk to a human?
                </h3>
                <p className="text-gray-600 text-sm">
                  Yes! Click the "Talk to human" button in the chat to request escalation to a team member.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Chat Widget */}
      <ChatWidget />
    </div>
  )
}
