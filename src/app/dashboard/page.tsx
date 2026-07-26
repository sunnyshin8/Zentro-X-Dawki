import { cookies } from 'next/headers';
import { Box, Button, Chip, Container, Paper, Stack, Typography } from '@mui/material';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import HealthAndSafetyOutlinedIcon from '@mui/icons-material/HealthAndSafetyOutlined';
import LocalHospitalOutlinedIcon from '@mui/icons-material/LocalHospitalOutlined';
import MessageOutlinedIcon from '@mui/icons-material/MessageOutlined';
import PeopleAltOutlinedIcon from '@mui/icons-material/PeopleAltOutlined';
import PersonOutlineRoundedIcon from '@mui/icons-material/PersonOutlineRounded';
import ReviewsOutlinedIcon from '@mui/icons-material/ReviewsOutlined';
import TrendingUpRoundedIcon from '@mui/icons-material/TrendingUpRounded';
import VideoCallOutlinedIcon from '@mui/icons-material/VideoCallOutlined';
import { SESSION_COOKIE } from '@/services/auth/authCookie';
import { verifySessionToken } from '@/services/auth/authSecurity';
import { findUserById, type AuthUser } from '@/services/auth/authStore';
import OperationalIntelligencePanel from '@/components/operations/OperationalIntelligencePanel';

const DEMO_CLINICIAN_EMAIL = (process.env.DEMO_CLINICIAN_EMAIL || 'hemalrtntest@gmail.com').toLowerCase();

const prototypeStats = [
  { title: 'Appointments today', value: '12', detail: '3 awaiting confirmation', icon: <CalendarMonthOutlinedIcon /> },
  { title: 'Upcoming appointments', value: '38', detail: 'Next 7 days', icon: <TrendingUpRoundedIcon /> },
  { title: 'Synthetic patient records', value: '1.8K', detail: 'Prototype dataset only', icon: <PeopleAltOutlinedIcon /> },
  { title: 'Unread messages', value: '17', detail: '5 marked priority', icon: <MessageOutlinedIcon /> },
  { title: 'Open clinical reviews', value: '6', detail: '2 require urgent review', icon: <ReviewsOutlinedIcon /> },
  { title: 'Telehealth sessions', value: '9', detail: '4 remaining today', icon: <VideoCallOutlinedIcon /> },
];

const prototypeActivity = [
  { time: '10:45', title: 'Clinical review acknowledged', detail: 'Synthetic journey DJ-1048 · urgent queue', tone: '#a8671f' },
  { time: '10:30', title: 'Consultation completed', detail: 'Telehealth follow-up · general medicine', tone: '#238277' },
  { time: '09:50', title: 'Appointment confirmed', detail: 'Synthetic patient P-208 · cardiology', tone: '#397c9b' },
  { time: '09:15', title: 'Support message received', detail: 'Patient support queue · priority', tone: '#397c9b' },
  { time: '08:40', title: 'Follow-up reminder delivered', detail: 'Synthetic care journey DJ-1039', tone: '#238277' },
  { time: '08:00', title: 'Appointment cancelled', detail: 'Slot returned to scheduling inventory', tone: '#b47b22' },
];

const prototypeSchedule = [
  { time: '11:30', type: 'Video consultation', department: 'General medicine', status: 'Confirmed' },
  { time: '12:15', type: 'Dawki review follow-up', department: 'Care navigation', status: 'Needs review' },
  { time: '14:00', type: 'Clinic consultation', department: 'Cardiology', status: 'Confirmed' },
  { time: '15:30', type: 'Video consultation', department: 'Dermatology', status: 'Awaiting confirmation' },
];

const prototypeQueue = [
  { id: 'DJ-1048', priority: 'Urgent', reason: 'Persistent red-flag answers', waiting: '8 min' },
  { id: 'DJ-1051', priority: 'Urgent', reason: 'Follow-up could not be completed', waiting: '4 min' },
  { id: 'DJ-1043', priority: 'Routine', reason: 'Clinician verification requested', waiting: '22 min' },
];

async function authenticatedUser() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const payload = token ? verifySessionToken(token) : null;
  const user = payload ? await findUserById(payload.sub) : null;
  return payload && user?.verified && user.sessionVersion === payload.version ? user : null;
}

function PatientDashboard({ user }: { user: AuthUser }) {
  const actions = [
    { title: 'Start Dawki intake', detail: 'Use a guided health workflow with clear safety boundaries.', href: '/dawki/fever', icon: <HealthAndSafetyOutlinedIcon /> },
    { title: 'My appointments', detail: 'Book, review, or cancel appointments connected to your account.', href: '/appointments', icon: <CalendarMonthOutlinedIcon /> },
    { title: 'Telehealth', detail: 'Join a scheduled video consultation or clinician verification.', href: '/telehealth', icon: <VideoCallOutlinedIcon /> },
    { title: 'Health records', detail: 'Upload prescriptions, CBC reports, lipid profiles, and other documents for review.', href: '/health-records', icon: <DescriptionOutlinedIcon /> },
  ];

  return (
    <Box component="main" sx={{ minHeight: '100vh', bgcolor: '#f5f8f8', py: { xs: 5, md: 7 } }}>
      <Container maxWidth="lg">
        <Typography variant="overline" sx={{ color: '#147b70', fontWeight: 850, letterSpacing: '.11em' }}>MY ZENTRO</Typography>
        <Typography variant="h2" component="h1" sx={{ mt: 0.5, color: '#17383e', fontSize: { xs: '2rem', md: '2.7rem' }, letterSpacing: '-.03em' }}>
          Welcome, {user.fullName.split(' ')[0]}
        </Typography>
        <Typography sx={{ mt: 1, color: '#657a7e' }}>Manage your care workflows and appointments securely.</Typography>

        <AlertCard />

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' }, gap: 2.5, mt: 3 }}>
          {actions.map((action) => (
            <Paper key={action.title} elevation={0} sx={{ p: 3, border: '1px solid #dfe8e9', borderRadius: 3, bgcolor: '#fff' }}>
              <Box sx={{ width: 44, height: 44, display: 'grid', placeItems: 'center', borderRadius: 2, bgcolor: '#edf5f4', color: '#176f6b', mb: 2 }}>{action.icon}</Box>
              <Typography variant="h6" sx={{ color: '#1b3d43', fontWeight: 750 }}>{action.title}</Typography>
              <Typography variant="body2" sx={{ mt: 1, mb: 2.5, color: '#718589', lineHeight: 1.6 }}>{action.detail}</Typography>
              <Button href={action.href} endIcon={<ArrowForwardRoundedIcon />}>Open</Button>
            </Paper>
          ))}
        </Box>

        <Paper elevation={0} sx={{ mt: 3, p: 3, border: '1px solid #dfe8e9', borderRadius: 3, bgcolor: '#fff' }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={2}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <PersonOutlineRoundedIcon sx={{ color: '#147b70' }} />
              <Box>
                <Typography sx={{ color: '#23474d', fontWeight: 750 }}>Patient account</Typography>
                <Typography variant="body2" sx={{ color: '#718589' }}>{user.email} · No prototype clinical records are shown.</Typography>
              </Box>
            </Stack>
            <Button href="/clinician-signup" variant="outlined" startIcon={<LocalHospitalOutlinedIcon />}>
              Apply as a clinician
            </Button>
          </Stack>
        </Paper>
      </Container>
    </Box>
  );
}

function AlertCard() {
  return (
    <Paper elevation={0} sx={{ mt: 3.5, p: { xs: 2.5, md: 3 }, border: '1px solid #cfe2e0', borderRadius: 3, bgcolor: '#edf7f5' }}>
      <Typography sx={{ color: '#1e5555', fontWeight: 750 }}>Your dashboard contains only information connected to your account.</Typography>
      <Typography variant="body2" sx={{ mt: 0.5, color: '#5d777a' }}>Operational prototype records are restricted to the authorized demo clinician.</Typography>
    </Paper>
  );
}

function PrototypeOperationsDashboard() {
  return (
    <Box component="main" sx={{ minHeight: '100vh', bgcolor: '#f5f8f8', py: { xs: 5, md: 7 } }}>
      <Container maxWidth="lg">
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'flex-end' }} spacing={2} sx={{ mb: 4 }}>
          <Box>
            <Typography variant="overline" sx={{ color: '#147b70', fontWeight: 850, letterSpacing: '.11em' }}>CARE OPERATIONS</Typography>
            <Typography variant="h2" component="h1" sx={{ mt: 0.5, color: '#17383e', fontSize: { xs: '2rem', md: '2.7rem' }, letterSpacing: '-.03em' }}>Operations overview</Typography>
            <Typography sx={{ mt: 1, color: '#657a7e' }}>Appointments, synthetic patient journeys, and review work in one place.</Typography>
          </Box>
          <Chip label="Restricted prototype data" size="small" sx={{ alignSelf: { xs: 'flex-start', sm: 'auto' }, bgcolor: '#fff', border: '1px solid #d7e2e3', color: '#607579', fontWeight: 700 }} />
        </Stack>

        <Paper elevation={0} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'auto 1fr auto' }, alignItems: 'center', gap: 3, p: { xs: 3, md: 3.5 }, mb: 3, borderRadius: 3.5, color: '#fff', bgcolor: '#123c42', border: '1px solid #244d53', boxShadow: '0 18px 40px rgba(22,61,67,.15)' }}>
          <Box sx={{ width: 56, height: 56, borderRadius: 2.5, display: 'grid', placeItems: 'center', bgcolor: 'rgba(126,207,197,.13)', color: '#89d1c8', border: '1px solid rgba(137,209,200,.2)' }}><HealthAndSafetyOutlinedIcon sx={{ fontSize: 30 }} /></Box>
          <Box>
            <Stack direction="row" alignItems="center" spacing={1}><Typography variant="h5" sx={{ color: '#fff', fontWeight: 750 }}>Dawki workflow</Typography><Chip label="MVP" size="small" sx={{ height: 22, bgcolor: '#dff1ee', color: '#0a625e', fontWeight: 850 }} /></Stack>
            <Typography sx={{ mt: 0.75, maxWidth: 650, color: '#bfd0d2', lineHeight: 1.6 }}>Begin structured fever intake or continue urgent synthetic journeys through the clinician review queue.</Typography>
            <Typography variant="caption" sx={{ display: 'block', mt: 0.75, color: '#8fa9ad' }}>Prototype records are synthetic. Clinical decisions require qualified human review.</Typography>
          </Box>
          <Stack spacing={1.25}>
            <Button href="/dawki/fever" variant="contained" endIcon={<ArrowForwardRoundedIcon />} sx={{ bgcolor: '#fff', color: '#123c42', '&:hover': { bgcolor: '#eaf4f3' } }}>Start intake</Button>
            <Button href="/clinician/reviews" variant="outlined" startIcon={<FactCheckOutlinedIcon />} sx={{ color: '#fff', borderColor: '#55787d' }}>Review queue</Button>
            <Button href="/clinician/health-records" variant="outlined" startIcon={<DescriptionOutlinedIcon />} sx={{ color: '#fff', borderColor: '#55787d' }}>Document review</Button>
          </Stack>
        </Paper>

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: 'repeat(3, 1fr)' }, gap: 2, mb: 3 }}>
          {prototypeStats.map((stat) => (
            <Paper key={stat.title} elevation={0} sx={{ p: 2.75, border: '1px solid #dfe8e9', borderRadius: 3, bgcolor: '#fff' }}>
              <Box sx={{ width: 40, height: 40, display: 'grid', placeItems: 'center', borderRadius: 2, bgcolor: '#edf5f4', color: '#176f6b', mb: 2 }}>{stat.icon}</Box>
              <Typography variant="h4" sx={{ color: '#193d43', fontWeight: 750 }}>{stat.value}</Typography>
              <Typography sx={{ mt: 0.5, color: '#324f54', fontWeight: 700 }}>{stat.title}</Typography>
              <Typography variant="body2" sx={{ mt: 0.5, color: '#7a8d90' }}>{stat.detail}</Typography>
            </Paper>
          ))}
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.1fr .9fr' }, gap: 2.5, mb: 3 }}>
          <Paper elevation={0} sx={{ p: 3, border: '1px solid #dfe8e9', borderRadius: 3, bgcolor: '#fff' }}>
            <Typography variant="h6" sx={{ color: '#1b3d43', fontWeight: 750 }}>Today&apos;s prototype schedule</Typography>
            <Typography variant="body2" sx={{ color: '#778b8e', mb: 2 }}>Synthetic appointments for demonstration</Typography>
            {prototypeSchedule.map((item, index) => (
              <Stack key={`${item.time}-${item.type}`} direction="row" spacing={2} alignItems="center" sx={{ py: 1.65, borderTop: index ? '1px solid #edf1f1' : 'none' }}>
                <Typography sx={{ width: 48, color: '#45666b', fontWeight: 750 }}>{item.time}</Typography>
                <Box sx={{ flex: 1 }}><Typography sx={{ color: '#294a50', fontWeight: 700 }}>{item.type}</Typography><Typography variant="body2" sx={{ color: '#7a8c8f' }}>{item.department}</Typography></Box>
                <Chip label={item.status} size="small" color={item.status === 'Confirmed' ? 'success' : item.status === 'Needs review' ? 'warning' : 'default'} />
              </Stack>
            ))}
          </Paper>
          <Paper elevation={0} sx={{ p: 3, border: '1px solid #dfe8e9', borderRadius: 3, bgcolor: '#fff' }}>
            <Typography variant="h6" sx={{ color: '#1b3d43', fontWeight: 750 }}>Clinical safety queue</Typography>
            <Typography variant="body2" sx={{ color: '#778b8e', mb: 2 }}>Synthetic cases awaiting action</Typography>
            {prototypeQueue.map((item) => (
              <Box key={item.id} sx={{ p: 1.75, mb: 1.25, borderRadius: 2, bgcolor: '#f7faf9', border: '1px solid #e0e9e8' }}>
                <Stack direction="row" justifyContent="space-between"><Typography sx={{ color: '#294a50', fontWeight: 800 }}>{item.id}</Typography><Chip label={item.priority} size="small" color={item.priority === 'Urgent' ? 'warning' : 'default'} /></Stack>
                <Typography variant="body2" sx={{ mt: 0.75, color: '#5f767a' }}>{item.reason}</Typography>
                <Typography variant="caption" sx={{ color: '#89999c' }}>Waiting {item.waiting}</Typography>
              </Box>
            ))}
          </Paper>
        </Box>

        <OperationalIntelligencePanel />

        <Paper elevation={0} sx={{ p: { xs: 2.5, md: 3.5 }, border: '1px solid #dfe8e9', borderRadius: 3, bgcolor: '#fff' }}>
          <Typography variant="h6" sx={{ color: '#1b3d43', fontWeight: 750 }}>Recent prototype activity</Typography>
          <Typography variant="body2" sx={{ mt: 0.25, mb: 2, color: '#778b8e' }}>Latest synthetic operational events</Typography>
          {prototypeActivity.map((item, index) => (
            <Box key={`${item.time}-${item.title}`} sx={{ display: 'grid', gridTemplateColumns: { xs: '52px 1fr', sm: '72px 1fr auto' }, gap: 2, alignItems: 'center', py: 1.7, borderTop: index ? '1px solid #edf1f1' : 'none' }}>
              <Typography variant="body2" sx={{ color: '#809194' }}>{item.time}</Typography>
              <Box><Stack direction="row" spacing={1} alignItems="center"><Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: item.tone }} /><Typography sx={{ color: '#294a50', fontWeight: 700 }}>{item.title}</Typography></Stack><Typography variant="body2" sx={{ mt: 0.35, ml: 1.9, color: '#7a8c8f' }}>{item.detail}</Typography></Box>
              <Typography variant="caption" sx={{ display: { xs: 'none', sm: 'block' }, color: '#8b9a9d' }}>Today</Typography>
            </Box>
          ))}
        </Paper>
      </Container>
    </Box>
  );
}

export default async function DashboardPage() {
  const user = await authenticatedUser();
  if (!user) return null;
  const isAuthorizedDemoClinician = user.email.toLowerCase() === DEMO_CLINICIAN_EMAIL
    && ['clinician', 'admin'].includes(user.role);
  return isAuthorizedDemoClinician ? <PrototypeOperationsDashboard /> : <PatientDashboard user={user} />;
}
