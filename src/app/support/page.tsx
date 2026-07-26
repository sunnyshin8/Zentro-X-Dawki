'use client';

import React, { useState } from 'react';
import { Container, Typography, Box, TextField, Button, CircularProgress, Paper, Stack } from '@mui/material';
import SendIcon from '@mui/icons-material/Send';
import SmartToyIcon from '@mui/icons-material/SmartToy';
import PersonIcon from '@mui/icons-material/Person';
import type { AppointmentSlot } from '@/components/ChatInterface';

interface SupportMessage { id: number; from: string; text: string; appointmentSlots?: AppointmentSlot[] }

function slotLabel(slot: AppointmentSlot) {
  const date = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
    .format(new Date(`${slot.date}T00:00:00Z`));
  const [hours, minutes] = slot.time.split(':').map(Number);
  return `${date}, ${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours >= 12 ? 'PM' : 'AM'}`;
}

export default function SupportPage() {
  const [messages, setMessages] = useState<SupportMessage[]>([
    { id: 1, from: 'agent', text: 'Hello! I\'m your AI healthcare assistant. How can I help you with Zentro today?' },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const callGeminiAPI = async (userMessage: string) => {
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: userMessage,
          context: 'healthcare_support'
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to get response');
      }

      const data = await response.json();
      return {
        text: data.response || 'I apologize, but I\'m having trouble responding right now. Please try again or contact our support team directly.',
        appointmentSlots: data.action?.type === 'appointment_offer' ? data.action.slots as AppointmentSlot[] : undefined,
      };
    } catch (error) {
      console.error('Gemini API error:', error);
      return { text: 'I\'m experiencing some technical difficulties. Please try again in a moment or contact our support team for assistance.' };
    }
  };

  const send = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = input;
    setMessages((m) => [...m, { id: m.length + 1, from: 'user', text: userMessage }]);
    setInput('');
    setIsLoading(true);

    const aiResponse = await callGeminiAPI(userMessage);
    setMessages((m) => [...m, { id: m.length + 2, from: 'agent', ...aiResponse }]);
    setIsLoading(false);
  };

  const bookAppointment = async (slot: AppointmentSlot) => {
    if (isLoading) return;
    setMessages((current) => current.map((message) => ({ ...message, appointmentSlots: undefined })));
    setIsLoading(true);
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Confirm appointment booking', appointmentSelection: slot }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'The appointment could not be booked.');
      setMessages((current) => [...current, { id: Date.now(), from: 'agent', text: data.response }]);
    } catch (error) {
      setMessages((current) => [...current, {
        id: Date.now(),
        from: 'agent',
        text: error instanceof Error ? error.message : 'The appointment could not be booked.',
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#f5f8f8', py: 8 }}>
      <Container maxWidth="md">
        <Typography 
          variant="h3" 
          component="h1" 
          sx={{
            mb: 1,
            fontWeight: 750,
            color: '#102f35',
            textAlign: 'center',
            letterSpacing: '-0.035em'
          }}
        >
          AI Healthcare Support
        </Typography>
        <Typography 
          variant="body1" 
          sx={{ 
            mb: 4, 
            textAlign: 'center',
            color: '#60767a',
          }}
        >
          Guidance and navigation support powered by clinical routing pathways.
        </Typography>

        <Paper 
          elevation={0}
          sx={{
            bgcolor: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #dfe8e9',
            p: 4,
            boxShadow: '0 12px 32px rgba(24, 61, 67, 0.08)',
            minHeight: '65vh',
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          <Box 
            sx={{
              flexGrow: 1,
              overflowY: 'auto',
              mb: 3,
              maxHeight: '55vh',
              pr: 1,
              '&::-webkit-scrollbar': {
                width: '6px',
              },
              '&::-webkit-scrollbar-track': {
                background: '#f1f1f1',
                borderRadius: '10px',
              },
              '&::-webkit-scrollbar-thumb': {
                background: '#c1c1c1',
                borderRadius: '10px',
              }
            }}
          >
            {messages.map((m) => (
              <Box 
                key={m.id} 
                sx={{
                  display: 'flex',
                  justifyContent: m.from === 'user' ? 'flex-end' : 'flex-start',
                  mb: 3
                }}
              >
                <Box 
                  sx={{
                    maxWidth: '75%',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 1.5,
                    flexDirection: m.from === 'user' ? 'row-reverse' : 'row'
                  }}
                >
                  <Box 
                    sx={{
                      width: 36,
                      height: 36,
                      borderRadius: '50%',
                      bgcolor: m.from === 'user' ? '#0b6f73' : '#e1f2f1',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    {m.from === 'user' ?
                      <PersonIcon sx={{ color: '#ffffff', fontSize: 18 }} /> :
                      <SmartToyIcon sx={{ color: '#075f66', fontSize: 18 }} />
                    }
                  </Box>
                  <Box 
                    sx={{
                      bgcolor: m.from === 'user' ? '#0b6f73' : '#eef6f5',
                      color: m.from === 'user' ? '#ffffff' : '#17383e',
                      p: 2,
                      borderRadius: m.from === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                      border: '1px solid',
                      borderColor: m.from === 'user' ? '#07575b' : '#dce7e9',
                      boxShadow: '0 2px 8px rgba(24, 61, 67, 0.04)'
                    }}
                  >
                    <Typography variant="body1" sx={{ lineHeight: 1.5, fontSize: '0.975rem' }}>
                      {m.text}
                    </Typography>
                    {m.appointmentSlots?.map((slot) => (
                      <Button
                        key={`${slot.clinician}-${slot.date}-${slot.time}`}
                        fullWidth
                        variant="contained"
                        disabled={isLoading}
                        onClick={() => bookAppointment(slot)}
                        sx={{ 
                          mt: 1.5, 
                          bgcolor: '#ffffff', 
                          color: '#0b6f73', 
                          border: '1px solid #b8dcda',
                          justifyContent: 'flex-start', 
                          textAlign: 'left', 
                          '&:hover': { bgcolor: '#f7fbfb', borderColor: '#0b6f73' } 
                        }}
                      >
                        {slot.clinician} · {slotLabel(slot)} · Book
                      </Button>
                    ))}
                  </Box>
                </Box>
              </Box>
            ))}
            {isLoading && (
              <Box sx={{ display: 'flex', justifyContent: 'flex-start', mb: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Box sx={{
                    width: 36,
                    height: 36,
                    borderRadius: '50%',
                    bgcolor: '#e1f2f1',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}>
                    <SmartToyIcon sx={{ color: '#075f66', fontSize: 18 }} />
                  </Box>
                  <Box sx={{
                    bgcolor: '#eef6f5',
                    p: 2,
                    borderRadius: '16px 16px 16px 4px',
                    border: '1px solid #dce7e9',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.5
                  }}>
                    <CircularProgress size={16} sx={{ color: '#0b6f73' }} />
                    <Typography variant="body2" sx={{ color: '#60767a' }}>Thinking...</Typography>
                  </Box>
                </Box>
              </Box>
            )}
          </Box>

          <Box 
            sx={{
              display: 'flex',
              gap: 1.5,
              bgcolor: '#f8f9fa',
              borderRadius: '12px',
              p: 1,
              border: '1px solid #dee2e6'
            }}
          >
            <TextField
              fullWidth
              placeholder="Ask about appointments, symptoms, or Zentro features..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={handleKeyPress}
              disabled={isLoading}
              variant="standard"
              InputProps={{
                disableUnderline: true,
                sx: {
                  px: 2,
                  py: 1,
                  color: '#17383e',
                  fontSize: '0.95rem'
                }
              }}
            />
            <Button
              variant="contained"
              onClick={send}
              disabled={isLoading || !input.trim()}
              sx={{
                bgcolor: '#0b6f73',
                borderRadius: '8px',
                px: 3,
                '&:hover': {
                  bgcolor: '#07575b',
                }
              }}
            >
              <SendIcon />
            </Button>
          </Box>
          <Typography variant="caption" sx={{ color: '#60767a', textAlign: 'center', mt: 2 }}>
            Dawki provides general information and care navigation only, not diagnosis, prescribing, or emergency care. See Terms for the full clinical-use boundary.
          </Typography>
        </Paper>
      </Container>
    </Box>
  );
}
