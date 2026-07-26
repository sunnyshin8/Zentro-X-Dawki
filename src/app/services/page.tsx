'use client';

import React from 'react';
import { Box, Container, Typography, Card, CardContent, List, ListItem, ListItemText, Stack } from '@mui/material';
import SmartToyRoundedIcon from '@mui/icons-material/SmartToyRounded';
import AutoStoriesRoundedIcon from '@mui/icons-material/AutoStoriesRounded';
import LocalHospitalRoundedIcon from '@mui/icons-material/LocalHospitalRounded';
import FitnessCenterRoundedIcon from '@mui/icons-material/FitnessCenterRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';

export default function Services() {
  const mainServices = [
    {
      title: 'AI Health Assistant',
      description: 'Get instant answers to your health-related questions through our advanced AI-powered chat interface.',
      icon: <SmartToyRoundedIcon sx={{ fontSize: 28, color: '#0b6f73' }} />,
      features: ['24/7 Availability', 'Multilingual Support', 'Personalized Responses', 'Quick Symptom Analysis']
    },
    {
      title: 'Health Information',
      description: 'Access reliable and up-to-date health information on various topics and conditions.',
      icon: <AutoStoriesRoundedIcon sx={{ fontSize: 28, color: '#0b6f73' }} />,
      features: ['Expert-Reviewed Content', 'Easy to Understand', 'Regular Updates', 'Comprehensive Coverage']
    },
    {
      title: 'Symptom Guidance',
      description: 'Get preliminary guidance about your symptoms and understand when to seek professional medical help.',
      icon: <LocalHospitalRoundedIcon sx={{ fontSize: 28, color: '#0b6f73' }} />,
      features: ['AI-Powered Analysis', 'Risk Assessment', 'Treatment Suggestions', 'Emergency Guidance']
    },
    {
      title: 'Health Tips & Wellness',
      description: 'Receive personalized health tips and wellness recommendations for a healthier lifestyle.',
      icon: <FitnessCenterRoundedIcon sx={{ fontSize: 28, color: '#0b6f73' }} />,
      features: ['Personalized Advice', 'Diet Guidelines', 'Exercise Plans', 'Mental Wellness Tips']
    }
  ];

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#f5f8f8', py: 8 }}>
      <Container maxWidth="lg">
        <Typography 
          variant="h3" 
          component="h1" 
          sx={{ 
            mb: 2, 
            textAlign: 'center',
            color: '#102f35',
            fontWeight: 750,
            letterSpacing: '-0.035em'
          }}
        >
          Our Healthcare Services
        </Typography>
        <Typography 
          variant="body1" 
          sx={{ 
            mb: 6, 
            textAlign: 'center',
            color: '#60767a',
            maxWidth: 600,
            mx: 'auto'
          }}
        >
          Guidance, intelligence, and digital resources designed for professional health navigation.
        </Typography>

        <Box sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' },
          gap: 4
        }}>
          {mainServices.map((service) => (
            <Card 
              key={service.title}
              sx={{
                bgcolor: '#ffffff',
                border: '1px solid #dfe8e9',
                borderRadius: '16px',
                boxShadow: '0 12px 32px rgba(24, 61, 67, 0.08)',
                overflow: 'hidden',
                '&:hover': {
                  transform: 'translateY(-4px)',
                  boxShadow: '0 16px 40px rgba(24, 61, 67, 0.12)',
                },
                transition: 'all 0.3s ease'
              }}
            >
              <CardContent sx={{ p: 4 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
                  <Box sx={{
                    p: 1.5,
                    borderRadius: '12px',
                    bgcolor: '#e1f2f1',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    mr: 2
                  }}>
                    {service.icon}
                  </Box>
                  <Typography 
                    variant="h5" 
                    component="h2"
                    sx={{
                      color: '#17383e',
                      fontWeight: 700
                    }}
                  >
                    {service.title}
                  </Typography>
                </Box>
                
                <Typography 
                  variant="body1" 
                  sx={{ 
                    mb: 3,
                    color: '#60767a',
                    lineHeight: 1.6
                  }}
                >
                  {service.description}
                </Typography>

                <List sx={{ p: 0 }}>
                  {service.features.map((feature, featureIndex) => (
                    <ListItem key={featureIndex} sx={{ px: 0, py: 0.75 }}>
                      <CheckCircleRoundedIcon sx={{ color: '#238277', fontSize: 18, mr: 1.25, shrink: 0 }} />
                      <ListItemText 
                        primary={feature}
                        sx={{
                          m: 0,
                          '& .MuiTypography-root': {
                            color: '#17383e',
                            fontSize: '0.95rem',
                            fontWeight: 500
                          }
                        }}
                      />
                    </ListItem>
                  ))}
                </List>
              </CardContent>
            </Card>
          ))}
        </Box>

        <Box sx={{ mt: 8, textAlign: 'center', maxWidth: 700, mx: 'auto' }}>
          <Typography 
            variant="h6"
            sx={{
              color: '#60767a',
              fontStyle: 'italic',
              fontWeight: 400,
              lineHeight: 1.6
            }}
          >
            “Your health is our priority. We’re here to support your wellness journey every step of the way.”
          </Typography>
        </Box>
      </Container>
    </Box>
  );
}
