'use client';

import { createTheme } from '@mui/material/styles';

export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#0b6f73',
      light: '#5aa9a7',
      dark: '#07575b',
      contrastText: '#ffffff',
    },
    secondary: {
      main: '#315e67',
      light: '#7f9da3',
      dark: '#193d43',
      contrastText: '#ffffff',
    },
    background: {
      default: '#f5f8f8',
      paper: '#ffffff',
    },
    text: {
      primary: '#17383e',
      secondary: '#60767a',
    },
    success: {
      main: '#2a9d8f',
    },
    warning: {
      main: '#e9c46a',
    },
    error: {
      main: '#e76f51',
    },
  },
  typography: {
    fontFamily: 'var(--font-geist-sans)',
    h1: {
      fontFamily: 'var(--font-geist-sans)',
      fontWeight: 750,
      color: '#17383e',
      letterSpacing: '-0.04em',
    },
    h2: {
      fontFamily: 'var(--font-geist-sans)',
      fontWeight: 750,
      color: '#17383e',
      letterSpacing: '-0.025em',
    },
    h3: {
      fontFamily: 'var(--font-geist-sans)',
      fontWeight: 700,
    },
    button: {
      textTransform: 'none',
      fontWeight: 600,
    },
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          textTransform: 'none',
          boxShadow: 'none',
          '&:hover': {
            boxShadow: '0 6px 16px rgba(11, 71, 76, 0.14)',
          },
        },
        containedPrimary: {
          background: '#0b6f73',
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 14,
          boxShadow: '0 12px 32px rgba(24, 61, 67, 0.08)',
          border: '1px solid #dfe8e9',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: 8,
            backgroundColor: '#f8f9fa',
            '& fieldset': {
              borderColor: '#dee2e6',
            },
            '&:hover fieldset': {
              borderColor: '#00b4d8',
            },
            '&.Mui-focused fieldset': {
              borderColor: '#0077b6',
            },
          },
        },
      },
    },
  },
});
