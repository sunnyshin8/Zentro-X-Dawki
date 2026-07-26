import type { ReactNode } from 'react';
import Link from 'next/link';
import { Box, Container, Paper, Stack, Typography } from '@mui/material';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import HealthAndSafetyRoundedIcon from '@mui/icons-material/HealthAndSafetyRounded';

export default function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <Box component="main" sx={{ minHeight: 'calc(100vh - 72px)', display: 'grid', alignItems: 'center', bgcolor: '#f3f7f7', py: { xs: 5, md: 8 } }}>
      <Container maxWidth="md">
        <Paper elevation={0} sx={{ overflow: 'hidden', display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.08fr) minmax(280px, .92fr)' }, border: '1px solid #dce7e8', borderRadius: 4, boxShadow: '0 24px 60px rgba(25, 61, 67, .10)' }}>
          <Box sx={{ p: { xs: 3, sm: 5 } }}>
            <Link href="/" style={{ textDecoration: 'none' }}>
              <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 4 }}>
                <Box sx={{ width: 34, height: 34, display: 'grid', placeItems: 'center', borderRadius: 2, bgcolor: '#0b6f73', color: '#fff', fontWeight: 900 }}>Z</Box>
                <Typography sx={{ color: '#17383e', fontWeight: 850, fontSize: '1.1rem' }}>Zentro</Typography>
              </Stack>
            </Link>
            <Typography variant="h3" component="h1" sx={{ color: '#17383e', fontSize: { xs: '1.9rem', sm: '2.35rem' }, letterSpacing: '-.03em' }}>{title}</Typography>
            <Typography sx={{ mt: 1, mb: 3.5, color: '#687d81', lineHeight: 1.6 }}>{subtitle}</Typography>
            {children}
          </Box>
          <Box sx={{ display: { xs: 'none', md: 'flex' }, flexDirection: 'column', justifyContent: 'center', p: 4, bgcolor: '#123c42', color: '#fff' }}>
            <HealthAndSafetyRoundedIcon sx={{ color: '#81ccc3', fontSize: 38, mb: 2 }} />
            <Typography variant="h5" sx={{ color: '#fff', fontWeight: 750 }}>Secure access to connected care</Typography>
            <Typography sx={{ mt: 1.5, mb: 3, color: '#b9cccf', lineHeight: 1.65 }}>Your account connects Dawki intake, appointments, telehealth, and follow-up while preserving clear clinical boundaries.</Typography>
            <Stack spacing={1.5}>
              {['Email verification', 'Secure session cookies', 'Rate-limited access'].map((item) => (
                <Stack key={item} direction="row" spacing={1} alignItems="center">
                  <CheckCircleRoundedIcon sx={{ color: '#78c5bc', fontSize: 19 }} />
                  <Typography variant="body2" sx={{ color: '#d5e2e3', fontWeight: 650 }}>{item}</Typography>
                </Stack>
              ))}
            </Stack>
          </Box>
        </Paper>
      </Container>
    </Box>
  );
}
