'use client';

import React from 'react';
import Link from 'next/link';
import { Box, Button, Card, CardContent, Container, Typography, Stack } from '@mui/material';
import ChatInterface from '@/components/ChatInterface';
import KeyboardArrowRightRoundedIcon from '@mui/icons-material/KeyboardArrowRightRounded';

export default function Home() {
  const articles = [
    {
      title: "Understanding Diabetes: Prevention and Management",
      author: "Dr. Anjali Sharma",
      category: "Diabetes",
      readTime: "8 min read",
      views: "12.5k views"
    },
    {
      title: "Heart Health in Rural India: Common Risk Factors",
      author: "Dr. Rajesh Kumar",
      category: "Heart Health",
      readTime: "6 min read",
      views: "8.2k views"
    },
    {
      title: "Nutrition During Pregnancy: Essential Guidelines",
      author: "Dr. Priya Mehta",
      category: "Women's Health",
      readTime: "10 min read",
      views: "15.2k views"
    }
  ];

  const services = [
    {
      title: "AI-Powered Consultations",
      description: "Get instant medical advice from our advanced AI system trained on Indian healthcare patterns",
      icon: "🤖"
    },
    {
      title: "Multilingual Support",
      description: "Available in English and major Indian languages including Hindi, Tamil, Bengali, and more",
      icon: "🌐"
    },
    {
      title: "24/7 Emergency Care",
      description: "Round-the-clock emergency support with instant connection to local hospitals",
      icon: "🏥"
    },
    {
      title: "Health Assessment",
      description: "Comprehensive symptom checker with personalized health insights",
      icon: "📋"
    },
    {
      title: "Medical Records",
      description: "Secure digital health records accessible anytime, anywhere",
      icon: "📱"
    },
    {
      title: "Telemedicine",
      description: "Connect with verified doctors via video, voice, or chat consultations",
      icon: "👨‍⚕️"
    }
  ];

  return (
    <Box component="main" sx={{ minHeight: '100vh', bgcolor: '#f5f8f8' }}>
      {/* Hero Section with Chat Interface */}
      <Box
        component="section"
        sx={{
          py: { xs: 8, md: 10 },
          background: 'linear-gradient(180deg, #f7fbfb 0%, #eef6f6 100%)',
          borderBottom: '1px solid #dce7e9',
        }}
      >
        <Container maxWidth="md">
          <Typography
            variant="h4"
            component="h1"
            sx={{
              mb: 4,
              textAlign: 'center',
              fontWeight: 750,
              color: '#102f35',
              letterSpacing: '-0.03em',
            }}
          >
            Symptom Care Navigation & Support
          </Typography>
          <Box sx={{ maxWidth: 800, mx: 'auto' }}>
            <ChatInterface />
          </Box>
        </Container>
      </Box>

      {/* Health Articles Section */}
      <Box component="section" sx={{ py: 10, bgcolor: '#ffffff', borderBottom: '1px solid #dce7e9' }}>
        <Container maxWidth="lg">
          <Box sx={{ mb: 6 }}>
            <Typography
              variant="h2"
              sx={{
                fontSize: { xs: '2rem', md: '2.5rem' },
                fontWeight: 750,
                color: '#17383e',
                mb: 1,
              }}
            >
              Health Articles
            </Typography>
            <Typography variant="body1" sx={{ color: '#60767a' }}>
              Insights and medical guidance from our clinical partners
            </Typography>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: 4 }}>
            {articles.map((article, index) => (
              <Box key={index}>
                <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: '#ffffff' }}>
                  <CardContent sx={{ p: 4, display: 'flex', flexDirection: 'column', height: '100%' }}>
                    <Typography variant="caption" sx={{ color: '#0b6f73', fontWeight: 700, mb: 1, textTransform: 'uppercase' }}>
                      {article.category} · by {article.author}
                    </Typography>
                    <Typography variant="h5" component="h3" sx={{ color: '#17383e', fontWeight: 700, mb: 2, flexGrow: 1, lineHeight: 1.3 }}>
                      {article.title}
                    </Typography>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 3 }}>
                      <Typography variant="body2" sx={{ color: '#60767a' }}>{article.readTime}</Typography>
                      <Typography variant="body2" sx={{ color: '#dfe8e9' }}>•</Typography>
                      <Typography variant="body2" sx={{ color: '#60767a' }}>{article.views}</Typography>
                    </Stack>
                    <Button
                      component={Link}
                      href="/articles"
                      variant="outlined"
                      size="medium"
                      sx={{ alignSelf: 'flex-start', color: '#0b6f73', borderColor: '#0b6f73', '&:hover': { bgcolor: '#f7fbfb', borderColor: '#07575b' } }}
                    >
                      Read More
                    </Button>
                  </CardContent>
                </Card>
              </Box>
            ))}
          </Box>
        </Container>
      </Box>

      {/* Complete Healthcare Ecosystem */}
      <Box component="section" sx={{ py: 10, bgcolor: '#f5f8f8' }}>
        <Container maxWidth="lg">
          <Box sx={{ mb: 6, textAlign: 'center' }}>
            <Typography
              variant="h2"
              sx={{
                fontSize: { xs: '2rem', md: '2.5rem' },
                fontWeight: 750,
                color: '#17383e',
                mb: 2,
              }}
            >
              Complete Healthcare Ecosystem
            </Typography>
            <Typography variant="body1" sx={{ color: '#60767a', maxWidth: 700, mx: 'auto' }}>
              From AI-guided navigation to clinician-reviewed care, everything you need for safer medical outcomes.
            </Typography>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' }, gap: 4 }}>
            {services.map((service, index) => (
              <Box key={index}>
                <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: '#ffffff' }}>
                  <CardContent sx={{ p: 4, display: 'flex', flexDirection: 'column', height: '100%' }}>
                    <Box
                      sx={{
                        width: 50,
                        height: 50,
                        borderRadius: 2.5,
                        bgcolor: '#e1f2f1',
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: 24,
                        mb: 3
                      }}
                    >
                      {service.icon}
                    </Box>
                    <Typography variant="h6" component="h3" sx={{ color: '#17383e', fontWeight: 700, mb: 1.5 }}>
                      {service.title}
                    </Typography>
                    <Typography variant="body2" sx={{ color: '#60767a', flexGrow: 1, lineHeight: 1.6 }}>
                      {service.description}
                    </Typography>
                    <Button
                      component={Link}
                      href="/services"
                      endIcon={<KeyboardArrowRightRoundedIcon />}
                      sx={{ alignSelf: 'flex-start', mt: 3, p: 0, minWidth: 'auto', color: '#0b6f73', fontWeight: 700, '&:hover': { color: '#07575b', bgcolor: 'transparent' } }}
                    >
                      Learn more
                    </Button>
                  </CardContent>
                </Card>
              </Box>
            ))}
          </Box>
        </Container>
      </Box>
    </Box>
  );
}