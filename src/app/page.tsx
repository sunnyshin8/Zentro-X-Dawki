'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Box, Button, Chip, Container, Paper, Stack, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import CalendarMonthRoundedIcon from '@mui/icons-material/CalendarMonthRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import FactCheckRoundedIcon from '@mui/icons-material/FactCheckRounded';
import HealthAndSafetyRoundedIcon from '@mui/icons-material/HealthAndSafetyRounded';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined';
import VideoCallOutlinedIcon from '@mui/icons-material/VideoCallOutlined';

const reveal = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.2 },
  transition: { duration: 0.45 },
};

const workflowSteps = [
  { label: 'Structured intake', detail: 'Clear questions capture the information the workflow needs.' },
  { label: 'Safety screening', detail: 'Deterministic rules identify missing information and red flags.' },
  { label: 'Right next step', detail: 'Book follow-up or route urgent cases to a clinician review queue.' },
];

const capabilities = [
  {
    icon: <CalendarMonthRoundedIcon />,
    title: 'Connected scheduling',
    description: 'Move from an informational result to a persisted appointment without repeating the journey.',
  },
  {
    icon: <VideoCallOutlinedIcon />,
    title: 'Doctor verification',
    description: 'Continue non-emergency journeys through the existing telehealth workflow for clinician confirmation.',
  },
  {
    icon: <FactCheckRoundedIcon />,
    title: 'Clinical review queue',
    description: 'Urgent signals are persisted, prioritised, acknowledged, and resolved with traceable context.',
  },
];

export default function Home() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetch('/api/auth/session', { cache: 'no-store' }).then((response) => setIsLoggedIn(response.ok));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <Box component="main" sx={{ overflow: 'hidden' }}>
      <Box
        component="section"
        sx={{
          position: 'relative',
          borderBottom: '1px solid #dce7e9',
          background: 'linear-gradient(180deg, #f7fbfb 0%, #eef6f6 100%)',
          '&::after': {
            content: '""',
            position: 'absolute',
            width: 520,
            height: 520,
            top: -280,
            right: -100,
            borderRadius: '50%',
            background: 'rgba(31, 160, 164, 0.10)',
            filter: 'blur(12px)',
          },
        }}
      >
        <Container maxWidth="lg" sx={{ position: 'relative', zIndex: 1, py: { xs: 8, md: 12 } }}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.08fr) minmax(380px, .92fr)' },
              gap: { xs: 7, md: 9 },
              alignItems: 'center',
            }}
          >
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
              <Chip
                icon={<HealthAndSafetyRoundedIcon />}
                label="DAWKI · HEALTH WORKFLOW INTELLIGENCE"
                size="small"
                sx={{ mb: 3, bgcolor: '#e1f2f1', color: '#075f66', border: '1px solid #b8dcda', fontWeight: 800 }}
              />
              <Typography
                variant="h1"
                sx={{
                  maxWidth: 700,
                  color: '#102f35',
                  fontSize: { xs: '2.65rem', sm: '3.5rem', md: '4.3rem' },
                  lineHeight: 1.04,
                  letterSpacing: '-0.045em',
                  fontWeight: 750,
                }}
              >
                A safer path from health concern to human care.
              </Typography>
              <Typography
                variant="h6"
                sx={{ mt: 3, maxWidth: 640, color: '#526b70', fontWeight: 400, lineHeight: 1.65 }}
              >
                Dawki guides structured symptom intake, identifies operational safety signals, and connects
                patients with scheduling, telehealth, or clinician review without pretending to replace a doctor.
              </Typography>

              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mt: 4 }}>
                <Button
                  component={Link}
                  href="/dawki/fever"
                  variant="contained"
                  size="large"
                  endIcon={<ArrowForwardRoundedIcon />}
                  sx={{ px: 3, py: 1.35 }}
                >
                  Start a Dawki intake
                </Button>
                <Button
                  component={Link}
                  href={isLoggedIn ? '/dashboard' : '/about'}
                  variant="outlined"
                  size="large"
                  sx={{ px: 3, py: 1.35, bgcolor: '#fff' }}
                >
                  {isLoggedIn ? 'Open dashboard' : 'How it works'}
                </Button>
              </Stack>

              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={{ xs: 1, sm: 3 }} sx={{ mt: 4 }}>
                {['Informational support', 'Clinician escalation', 'Traceable actions'].map((item) => (
                  <Stack key={item} direction="row" spacing={0.75} alignItems="center">
                    <CheckCircleRoundedIcon sx={{ color: '#238277', fontSize: 18 }} />
                    <Typography variant="body2" sx={{ color: '#425e63', fontWeight: 650 }}>{item}</Typography>
                  </Stack>
                ))}
              </Stack>
            </motion.div>

            <motion.div initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.55, delay: 0.1 }}>
              <Paper
                elevation={0}
                sx={{
                  p: { xs: 2.5, sm: 3 },
                  border: '1px solid #cfe0e2',
                  borderRadius: 4,
                  bgcolor: '#fff',
                  boxShadow: '0 24px 60px rgba(25, 69, 76, 0.12)',
                }}
              >
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 3 }}>
                  <Box>
                    <Typography variant="overline" sx={{ color: '#6c8589', fontWeight: 800 }}>PATIENT JOURNEY</Typography>
                    <Typography variant="h5" sx={{ color: '#183b41', fontWeight: 750 }}>Fever care navigation</Typography>
                  </Box>
                  <Chip label="MVP" size="small" sx={{ bgcolor: '#edf7f5', color: '#176f67', fontWeight: 800 }} />
                </Stack>

                <Stack spacing={1.5}>
                  {workflowSteps.map((step, index) => (
                    <Box
                      key={step.label}
                      sx={{ display: 'grid', gridTemplateColumns: '38px 1fr', gap: 1.5, p: 1.75, borderRadius: 2.5, bgcolor: index === 2 ? '#eef8f5' : '#f7f9f9', border: '1px solid', borderColor: index === 2 ? '#c8e4dd' : '#edf1f1' }}
                    >
                      <Box sx={{ width: 38, height: 38, borderRadius: 2, bgcolor: index === 2 ? '#147b70' : '#dfecee', color: index === 2 ? '#fff' : '#315e64', display: 'grid', placeItems: 'center', fontWeight: 800 }}>
                        {index + 1}
                      </Box>
                      <Box>
                        <Typography sx={{ color: '#193d43', fontWeight: 750 }}>{step.label}</Typography>
                        <Typography variant="body2" sx={{ mt: 0.25, color: '#63797d', lineHeight: 1.5 }}>{step.detail}</Typography>
                      </Box>
                    </Box>
                  ))}
                </Stack>

                <Box sx={{ mt: 2.5, p: 2, borderRadius: 2.5, bgcolor: '#fff8e8', border: '1px solid #f0dfb5' }}>
                  <Stack direction="row" spacing={1.25} alignItems="flex-start">
                    <ShieldOutlinedIcon sx={{ color: '#8a6411', mt: 0.1 }} />
                    <Typography variant="body2" sx={{ color: '#72591d', lineHeight: 1.55 }}>
                      Emergency signals bypass routine video verification and show immediate escalation instructions.
                    </Typography>
                  </Stack>
                </Box>
              </Paper>
            </motion.div>
          </Box>
        </Container>
      </Box>

      <Box component="section" sx={{ py: { xs: 8, md: 11 }, bgcolor: '#fff' }}>
        <Container maxWidth="lg">
          <motion.div {...reveal}>
            <Typography variant="overline" sx={{ color: '#147b70', fontWeight: 850, letterSpacing: '.12em' }}>
              ONE CONNECTED CARE PATH
            </Typography>
            <Typography variant="h2" sx={{ mt: 1, maxWidth: 720, color: '#17383e', fontSize: { xs: '2rem', md: '2.8rem' }, letterSpacing: '-.025em' }}>
              Designed around the next useful action not another disconnected answer.
            </Typography>
          </motion.div>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: 2.5, mt: 5 }}>
            {capabilities.map((item, index) => (
              <motion.div key={item.title} {...reveal} transition={{ duration: 0.45, delay: index * 0.08 }}>
                <Paper elevation={0} sx={{ height: '100%', p: 3.5, border: '1px solid #dfe8e9', borderRadius: 3, bgcolor: '#fbfcfc' }}>
                  <Box sx={{ width: 44, height: 44, display: 'grid', placeItems: 'center', borderRadius: 2.25, bgcolor: '#e4f2f1', color: '#0c716b', mb: 2.5 }}>
                    {item.icon}
                  </Box>
                  <Typography variant="h6" sx={{ color: '#1b3c42', fontWeight: 750 }}>{item.title}</Typography>
                  <Typography sx={{ mt: 1, color: '#64797d', lineHeight: 1.65 }}>{item.description}</Typography>
                </Paper>
              </motion.div>
            ))}
          </Box>
        </Container>
      </Box>

      <Box component="section" sx={{ py: { xs: 8, md: 10 }, bgcolor: '#102f35', color: '#fff' }}>
        <Container maxWidth="lg">
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '.9fr 1.1fr' }, gap: { xs: 5, md: 9 }, alignItems: 'center' }}>
            <motion.div {...reveal}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ color: '#8fd6cf', mb: 2 }}>
                <LockOutlinedIcon />
                <Typography variant="overline" sx={{ fontWeight: 850, letterSpacing: '.12em' }}>SAFETY & RELIABILITY</Typography>
              </Stack>
              <Typography variant="h2" sx={{ color: '#fff', fontSize: { xs: '2rem', md: '2.8rem' }, letterSpacing: '-.025em' }}>
                Trust is a system property, not a disclaimer.
              </Typography>
              <Typography sx={{ mt: 2, color: '#b9cbce', lineHeight: 1.75, maxWidth: 560 }}>
                Dawki combines explicit clinical boundaries with operational controls so failures remain visible,
                reviewable, and safe for the people depending on the workflow.
              </Typography>
              <Button component={Link} href="/terms" variant="outlined" endIcon={<ArrowForwardRoundedIcon />} sx={{ mt: 3, color: '#fff', borderColor: '#6ca6a8', '&:hover': { borderColor: '#fff', bgcolor: 'rgba(255,255,255,.06)' } }}>
                Read the safety boundary
              </Button>
            </motion.div>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
              {[
                ['Safe degradation', 'Unavailable services return an explicit state instead of stale clinical information.'],
                ['PHI-aware operations', 'Structured logs minimise sensitive content and preserve useful correlation context.'],
                ['Human oversight', 'Urgent cases enter a persisted clinician queue with clear review transitions.'],
                ['Audit integrity', 'New events are hash-chained and available through a signed, controlled export.'],
              ].map(([title, description]) => (
                <Box key={title} sx={{ p: 2.5, border: '1px solid #34565c', borderRadius: 2.5, bgcolor: 'rgba(255,255,255,.035)' }}>
                  <CheckCircleRoundedIcon sx={{ color: '#72c8be', fontSize: 20, mb: 1 }} />
                  <Typography sx={{ fontWeight: 750 }}>{title}</Typography>
                  <Typography variant="body2" sx={{ mt: 0.75, color: '#aebfc2', lineHeight: 1.55 }}>{description}</Typography>
                </Box>
              ))}
            </Box>
          </Box>
        </Container>
      </Box>

      <Box component="section" sx={{ py: { xs: 8, md: 10 }, bgcolor: '#f3f7f7' }}>
        <Container maxWidth="md">
          <motion.div {...reveal}>
            <Stack alignItems="center" textAlign="center">
              <Typography variant="h2" sx={{ color: '#17383e', fontSize: { xs: '2rem', md: '2.7rem' }, letterSpacing: '-.025em' }}>
                Begin with a structured, safety-aware intake.
              </Typography>
              <Typography sx={{ mt: 2, maxWidth: 620, color: '#61777b', lineHeight: 1.7 }}>
                Dawki’s current MVP supports fever care navigation. It provides informational guidance and routes
                next steps; all clinical decisions remain with qualified healthcare professionals.
              </Typography>
              <Button component={Link} href="/dawki/fever" variant="contained" size="large" endIcon={<ArrowForwardRoundedIcon />} sx={{ mt: 3, px: 3.5, py: 1.35 }}>
                Start Dawki
              </Button>
            </Stack>
          </motion.div>
        </Container>
      </Box>
    </Box>
  );
}
