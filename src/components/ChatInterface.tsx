'use client';

import { useState } from 'react';
import ChatMessage from './ChatMessage';
import ChatInput from './ChatInput';
import MedicalDisclaimer from './MedicalDisclaimer';

export type Message = {
  id: string;
  text: string;
  sender: 'user' | 'assistant';
  timestamp: Date;
  appointmentSlots?: AppointmentSlot[];
};

export interface AppointmentSlot {
  clinician: string;
  department: string;
  date: string;
  time: string;
  location: string;
}

interface ChatResponse {
  response?: string;
  error?: string;
  action?: { type: 'appointment_offer'; slots: AppointmentSlot[] } | { type: 'appointment_booked' };
}

export default function ChatInterface() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const handleSendMessage = async (text: string) => {
    if (!text.trim()) return;

    const newUserMessage: Message = {
      id: Date.now().toString(),
      text,
      sender: 'user',
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, newUserMessage]);
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMessage = errorData?.error || `HTTP ${response.status}: Failed to get response`;
        throw new Error(errorMessage);
      }

      const data = await response.json() as ChatResponse;

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: data.response || 'No response received',
        sender: 'assistant',
        timestamp: new Date(),
        appointmentSlots: data.action?.type === 'appointment_offer' ? data.action.slots : undefined,
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      console.error('Error sending message:', errorMessage);
      // Show error message in chat
      const errorMessage_display: Message = {
        id: (Date.now() + 1).toString(),
        text: `❌ Error: ${errorMessage}`,
        sender: 'assistant',
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage_display]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleBookAppointment = async (slot: AppointmentSlot) => {
    if (isLoading) return;
    setMessages((current) => [
      ...current.map((message) => ({ ...message, appointmentSlots: undefined })),
      {
        id: `${Date.now()}-confirmation`,
        text: `Confirm ${slot.clinician} on ${slot.date} at ${slot.time}`,
        sender: 'user',
        timestamp: new Date(),
      },
    ]);
    setIsLoading(true);
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Confirm appointment booking', appointmentSelection: slot }),
      });
      const data = await response.json() as ChatResponse;
      if (!response.ok) throw new Error(data.error || 'The appointment could not be booked.');
      setMessages((current) => [...current, {
        id: `${Date.now()}-booked`,
        text: data.response || 'Your appointment is confirmed.',
        sender: 'assistant',
        timestamp: new Date(),
      }]);
    } catch (error) {
      setMessages((current) => [...current, {
        id: `${Date.now()}-booking-error`,
        text: error instanceof Error ? error.message : 'The appointment could not be booked.',
        sender: 'assistant',
        timestamp: new Date(),
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[500px] w-[350px] bg-white border border-gray-200 shadow-2xl rounded-2xl overflow-hidden">
      <div className="bg-gradient-to-r from-blue-600 to-cyan-500 p-4 text-white flex justify-between items-center">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
          <span className="font-bold text-sm">Dawki Assistant</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto space-y-4 p-4 z-10 scrollbar-thin scrollbar-thumb-gray-200 scrollbar-track-transparent">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-500">
            <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mb-4">
              <svg className="w-8 h-8 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                  d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
              </svg>
            </div>
            <p className="text-base font-semibold text-gray-700">How can I help you?</p>
            <p className="text-sm text-gray-400 mt-1">Ask about symptoms, schemes, or reports.</p>
          </div>
        ) : (
          <>
            {messages.map(message => (
              <ChatMessage key={message.id} message={message} onBookAppointment={handleBookAppointment} bookingDisabled={isLoading} />
            ))}
            {isLoading && (
              <div className="flex items-center space-x-2 justify-center p-4">
                <div className="w-2 h-2 bg-blue-500 animate-ping [animation-delay:-0.3s] rounded-full"></div>
                <div className="w-2 h-2 bg-blue-500 animate-ping [animation-delay:-0.15s] rounded-full"></div>
                <div className="w-2 h-2 bg-blue-500 animate-ping rounded-full"></div>
              </div>
            )}
          </>
        )}
      </div>
      <div className="border-t border-gray-100 p-3 bg-gray-50 z-10">
        <ChatInput onSendMessage={handleSendMessage} disabled={isLoading} />
        <MedicalDisclaimer className="mt-2 text-center" />
      </div>
    </div>
  );
}
