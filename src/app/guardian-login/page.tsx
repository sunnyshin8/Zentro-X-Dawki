'use client';

import React, { useState } from 'react';
import {
  Container,
  Paper,
  TextField,
  Button,
  Typography,
  Box,
  Alert,
  Card,
  CardContent,
  Stepper,
  Step,
  StepLabel,
  Chip,
  Avatar,
  Stack,
} from '@mui/material';
import FamilyRestroomIcon from '@mui/icons-material/FamilyRestroom';
import SecurityIcon from '@mui/icons-material/Security';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import PersonIcon from '@mui/icons-material/Person';

interface PatientAccount {
  id: string;
  name: string;
  relationship: string;
  lastActive: string;
  riskLevel: string;
  profileImage?: string;
}

export default function GuardianLoginPage() {
  const [step, setStep] = useState(0);
  const [guardianEmail, setGuardianEmail] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<string | null>(null);

  const patientAccounts: PatientAccount[] = [
    {
      id: '1',
      name: 'John Smith',
      relationship: 'Father',
      lastActive: '2025-11-22',
      riskLevel: 'HIGH'
    },
    {
      id: '2',
      name: 'Mary Smith',
      relationship: 'Mother',
      lastActive: '2025-11-20',
      riskLevel: 'NORMAL'
    }
  ];

  const steps = ['Guardian Verification', 'Select Patient', 'Access Granted'];

  const handleSendCode = () => {
    if (guardianEmail) {
      setStep(1);
    }
  };

  const handleVerifyCode = () => {
    if (verificationCode === '123456') {
      setStep(2);
    } else {
      alert('Invalid verification code');
    }
  };

  const handlePatientSelection = (patientId: string) => {
    setSelectedPatient(patientId);
    setStep(3);
    setTimeout(() => {
      window.location.href = '/clinician';
    }, 2000);
  };

  const getRiskLevelColor = (level: string) => {
    switch (level) {
      case 'HIGH': return 'error';
      case 'MEDIUM': return 'warning';
      case 'NORMAL': return 'success';
      default: return 'default';
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#f5f8f8', py: 8 }}>
      <Container maxWidth="md">
        <Paper 
          elevation={0}
          sx={{ 
            p: 5, 
            borderRadius: '16px', 
            border: '1px solid #dfe8e9',
            boxShadow: '0 12px 32px rgba(24, 61, 67, 0.08)' 
          }}
        >
          <Box sx={{ textAlign: 'center', mb: 5 }}>
            <FamilyRestroomIcon sx={{ fontSize: '4.5rem', color: '#0b6f73', mb: 2 }} />
            <Typography variant="h4" sx={{ fontWeight: 750, color: '#102f35', mb: 1, letterSpacing: '-0.025em' }}>
              Guardian Access Portal
            </Typography>
            <Typography variant="body1" sx={{ color: '#60767a' }}>
              Secure access to manage your loved one’s healthcare
            </Typography>
          </Box>

          <Stepper activeStep={step} sx={{ mb: 5 }}>
            {steps.map((label) => (
              <Step key={label}>
                <StepLabel>{label}</StepLabel>
              </Step>
            ))}
          </Stepper>

          {step === 0 && (
            <Card elevation={0} sx={{ border: '1px solid #dfe8e9', bgcolor: '#ffffff' }}>
              <CardContent sx={{ p: 4 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
                  <SecurityIcon sx={{ fontSize: '2rem', color: '#0b6f73', mr: 2 }} />
                  <Typography variant="h6" sx={{ color: '#17383e', fontWeight: 700 }}>
                    Guardian Verification
                  </Typography>
                </Box>

                <Alert severity="info" sx={{ mb: 3, border: '1px solid #b8dcda', bgcolor: '#e1f2f1', color: '#075f66' }}>
                  Enter the email address you used when you were added as a guardian. We’ll send you a verification code for secure access.
                </Alert>

                <TextField
                  fullWidth
                  label="Guardian Email Address"
                  type="email"
                  value={guardianEmail}
                  onChange={(e) => setGuardianEmail(e.target.value)}
                  sx={{ mb: 3 }}
                  placeholder="guardian@email.com"
                />

                <Button
                  fullWidth
                  variant="contained"
                  onClick={handleSendCode}
                  disabled={!guardianEmail}
                  sx={{
                    bgcolor: '#0b6f73',
                    py: 1.75,
                    fontSize: '1rem',
                    fontWeight: 700,
                    '&:hover': { bgcolor: '#07575b' }
                  }}
                >
                  Send Verification Code
                </Button>
              </CardContent>
            </Card>
          )}

          {step === 1 && (
            <Card elevation={0} sx={{ border: '1px solid #dfe8e9', bgcolor: '#ffffff' }}>
              <CardContent sx={{ p: 4 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
                  <VerifiedUserIcon sx={{ fontSize: '2rem', color: '#2a9d8f', mr: 2 }} />
                  <Typography variant="h6" sx={{ color: '#17383e', fontWeight: 700 }}>
                    Enter Verification Code
                  </Typography>
                </Box>

                <Alert severity="success" sx={{ mb: 3 }}>
                  Verification code sent to <strong>{guardianEmail}</strong>. Please check your email and enter the 6-digit code below.
                </Alert>

                <TextField
                  fullWidth
                  label="6-Digit Verification Code"
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value)}
                  sx={{ mb: 3 }}
                  placeholder="123456"
                  inputProps={{ maxLength: 6 }}
                />

                <Stack direction="row" spacing={2}>
                  <Button
                    variant="outlined"
                    onClick={() => setStep(0)}
                    sx={{ flex: 1, py: 1.5, borderColor: '#0b6f73', color: '#0b6f73', '&:hover': { bgcolor: '#f7fbfb', borderColor: '#07575b' } }}
                  >
                    Back
                  </Button>
                  <Button
                    variant="contained"
                    onClick={handleVerifyCode}
                    disabled={verificationCode.length !== 6}
                    sx={{
                      flex: 2,
                      bgcolor: '#0b6f73',
                      py: 1.5,
                      fontWeight: 700,
                      '&:hover': { bgcolor: '#07575b' }
                    }}
                  >
                    Verify & Continue
                  </Button>
                </Stack>
              </CardContent>
            </Card>
          )}

          {step === 2 && (
            <Card elevation={0} sx={{ border: '1px solid #dfe8e9', bgcolor: '#ffffff' }}>
              <CardContent sx={{ p: 4 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
                  <PersonIcon sx={{ fontSize: '2rem', color: '#0b6f73', mr: 2 }} />
                  <Typography variant="h6" sx={{ color: '#17383e', fontWeight: 700 }}>
                    Select Patient Account
                  </Typography>
                </Box>

                <Alert severity="info" sx={{ mb: 3, border: '1px solid #b8dcda', bgcolor: '#e1f2f1', color: '#075f66' }}>
                  You are authorized to access the following patient accounts. Select the person you want to help manage.
                </Alert>

                <Stack spacing={2}>
                  {patientAccounts.map((patient) => (
                    <Card
                      key={patient.id}
                      elevation={0}
                      sx={{
                        cursor: 'pointer',
                        border: selectedPatient === patient.id ? '2px solid #0b6f73' : '1px solid #dfe8e9',
                        transition: 'all 0.3s ease',
                        '&:hover': {
                          boxShadow: '0 8px 24px rgba(24, 61, 67, 0.06)',
                          transform: 'translateY(-2px)'
                        }
                      }}
                      onClick={() => handlePatientSelection(patient.id)}
                    >
                      <CardContent sx={{ p: 3 }}>
                        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} spacing={2}>
                          <Stack direction="row" spacing={2.5} alignItems="center">
                            <Avatar sx={{
                              bgcolor: '#0b6f73',
                              width: 56,
                              height: 56,
                              fontSize: '1.4rem',
                              fontWeight: 'bold'
                            }}>
                              {patient.name.charAt(0)}
                            </Avatar>
                            <Box>
                              <Typography variant="h6" sx={{ fontWeight: 700, color: '#17383e' }}>
                                {patient.name}
                              </Typography>
                              <Typography variant="body2" sx={{ color: '#60767a', mb: 0.5 }}>
                                Your {patient.relationship}
                              </Typography>
                              <Typography variant="caption" sx={{ color: '#60767a' }}>
                                Last active: {new Date(patient.lastActive).toLocaleDateString()}
                              </Typography>
                            </Box>
                          </Stack>
                          <Stack alignItems={{ xs: 'flex-start', sm: 'flex-end' }} spacing={1} sx={{ alignSelf: { xs: 'stretch', sm: 'auto' } }}>
                            <Chip
                              label={`${patient.riskLevel} Risk`}
                              color={getRiskLevelColor(patient.riskLevel)}
                              size="small"
                              sx={{ fontWeight: 700 }}
                            />
                            <Typography variant="caption" sx={{ color: '#60767a' }}>
                              Click to access
                            </Typography>
                          </Stack>
                        </Stack>
                      </CardContent>
                    </Card>
                  ))}
                </Stack>
              </CardContent>
            </Card>
          )}

          {step === 3 && (
            <Card elevation={0} sx={{ border: '1px solid #dfe8e9', bgcolor: '#ffffff' }}>
              <CardContent sx={{ p: 4, textAlign: 'center' }}>
                <VerifiedUserIcon sx={{ fontSize: '4.5rem', color: '#2a9d8f', mb: 2 }} />
                <Typography variant="h5" sx={{ fontWeight: 750, color: '#17383e', mb: 2 }}>
                  Access Granted Successfully!
                </Typography>
                <Typography variant="body1" sx={{ color: '#60767a', mb: 4 }}>
                  You now have guardian access to manage the selected patient’s healthcare. Redirecting to their dashboard...
                </Typography>

                <Alert severity="warning" sx={{ textAlign: 'left' }}>
                  <strong>Remember:</strong> You are accessing someone else’s medical information. Please use this access responsibly and only for their healthcare benefit.
                </Alert>
              </CardContent>
            </Card>
          )}

          <Box sx={{ textAlign: 'center', mt: 5 }}>
            <Typography variant="body2" sx={{ color: '#60767a' }}>
              Need help? Contact our support team at support@Zentro.com
            </Typography>
          </Box>
        </Paper>
      </Container>
    </Box>
  );
}
