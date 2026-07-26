'use client';

import React from 'react';
import { 
  Card, 
  Container, 
  Typography, 
  Avatar, 
  Rating, 
  Box, 
  Chip,
  Stack
} from '@mui/material';
import { styled } from '@mui/material/styles';

const GridContainer = styled(Box)(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(3),
  marginBottom: theme.spacing(6),
  [theme.breakpoints.up('md')]: {
    gridTemplateColumns: 'repeat(3, 1fr)',
  },
}));

const GridItem = styled(Box)(() => ({
  width: '100%',
}));

const ReviewsContainer = styled(Box)(({ theme }) => ({
  display: 'flex',
  flexDirection: 'column',
  gap: theme.spacing(3),
}));

interface PatientReview {
  reviewId: string;
  patientInitials: string;
  age: string; 
  condition: string;
  rating: number;
  review: string;
  verifiedPurchase: boolean;
  date: string;
  helpfulCount: number;
}

const mockReviews: PatientReview[] = [
  {
    reviewId: "R1",
    patientInitials: "J.W.",
    age: "65+",
    condition: "Acid Reflux",
    rating: 5,
    review: "The recommended medication helped manage my acid reflux effectively. The app provided clear dosage instructions and helpful lifestyle tips.",
    verifiedPurchase: true,
    date: "2025-10-15",
    helpfulCount: 24
  },
  {
    reviewId: "R2",
    patientInitials: "M.S.",
    age: "45-54",
    condition: "Seasonal Allergies",
    rating: 4,
    review: "Great recommendations for my seasonal allergies. Would appreciate more natural remedy options.",
    verifiedPurchase: true,
    date: "2025-10-10",
    helpfulCount: 15
  },
  {
    reviewId: "R3",
    patientInitials: "A.K.",
    age: "35-44",
    condition: "Migraine",
    rating: 5,
    review: "The AI assistant helped me track my migraine triggers and suggested effective treatment options.",
    verifiedPurchase: true,
    date: "2025-10-05",
    helpfulCount: 32
  }
];

interface HealthArticle {
  id: string;
  title: string;
  summary: string;
  tags: string[];
  date: string;
  readTime: string;
}

const mockArticles: HealthArticle[] = [
  {
    id: "A1",
    title: "Understanding Common Medication Side Effects",
    summary: "Learn about potential side effects of common medications and how to manage them effectively.",
    tags: ["Medication Safety", "Healthcare", "Wellness"],
    date: "2025-10-20",
    readTime: "5 min"
  },
  {
    id: "A2",
    title: "Safe Medicine Storage Guidelines",
    summary: "Best practices for storing medications safely at home, especially in households with children.",
    tags: ["Safety", "Medicine Storage", "Family Health"],
    date: "2025-10-18",
    readTime: "4 min"
  },
  {
    id: "A3",
    title: "When to Seek Emergency Care vs. Self-Medication",
    summary: "Guidelines for determining whether to treat symptoms at home or seek professional medical care.",
    tags: ["Emergency Care", "Self-Care", "Healthcare"],
    date: "2025-10-15",
    readTime: "6 min"
  }
];

export default function ArticlesPage() {
  const articles = mockArticles;
  const reviews = mockReviews;

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#f5f8f8', py: 8 }}>
      <Container maxWidth="lg">
        {/* Articles Section */}
        <Typography 
          variant="h3" 
          component="h1" 
          sx={{
            color: '#102f35',
            fontWeight: 750,
            mb: 1,
            letterSpacing: '-0.035em'
          }}
        >
          Health & Wellness Articles
        </Typography>
        <Typography variant="body1" sx={{ color: '#60767a', mb: 4 }}>
          Stay informed with clinical guidance and health preservation articles.
        </Typography>

        <GridContainer>
          {articles.map((article) => (
            <GridItem key={article.id}>
              <Card sx={{
                p: 3,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                bgcolor: '#ffffff',
                border: '1px solid #dfe8e9',
                borderRadius: '14px',
                boxShadow: '0 12px 32px rgba(24, 61, 67, 0.08)'
              }}>
                <Typography variant="h5" sx={{ color: '#17383e', fontWeight: 700, mb: 1.5, lineHeight: 1.3 }}>
                  {article.title}
                </Typography>
                <Typography variant="body2" sx={{ mb: 3, color: '#60767a', lineHeight: 1.6 }}>
                  {article.summary}
                </Typography>
                <Box sx={{ mt: 'auto' }}>
                  <Box sx={{ mb: 2 }}>
                    {article.tags.map((tag) => (
                      <Chip
                        key={tag}
                        label={tag}
                        size="small"
                        sx={{ mr: 0.75, mb: 0.75, bgcolor: '#e1f2f1', color: '#075f66', border: '1px solid #b8dcda', fontWeight: 600 }}
                      />
                    ))}
                  </Box>
                  <Typography variant="caption" sx={{ color: '#60767a' }}>
                    {article.date} • {article.readTime} read
                  </Typography>
                </Box>
              </Card>
            </GridItem>
          ))}
        </GridContainer>

        {/* Reviews Section */}
        <Typography 
          variant="h3" 
          component="h2" 
          sx={{ color: '#102f35', fontWeight: 750, mt: 8, mb: 1, letterSpacing: '-0.03em' }}
        >
          User Experiences
        </Typography>
        <Typography variant="body1" sx={{ color: '#60767a', mb: 4 }}>
          Traceable review summaries from verified patients utilizing our clinical pathways.
        </Typography>

        <ReviewsContainer>
          {reviews.map((review) => (
            <Box key={review.reviewId}>
              <Card sx={{ 
                p: 3, 
                bgcolor: '#ffffff', 
                border: '1px solid #dfe8e9', 
                borderRadius: '14px', 
                boxShadow: '0 12px 32px rgba(24, 61, 67, 0.08)' 
              }}>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2.5 }}>
                  <Avatar sx={{ bgcolor: '#0b6f73', mr: 2, color: '#fff', fontWeight: 'bold' }}>
                    {review.patientInitials}
                  </Avatar>
                  <Box>
                    <Typography variant="subtitle1" sx={{ color: '#17383e', fontWeight: 700 }}>
                      {review.patientInitials} • Age: {review.age}
                    </Typography>
                    <Typography variant="caption" sx={{ color: '#60767a' }}>
                      Condition: {review.condition}
                    </Typography>
                  </Box>
                </Box>
                <Rating value={review.rating} readOnly sx={{ mb: 1.5, color: '#0b6f73' }} />
                <Typography variant="body1" sx={{ color: '#17383e', mb: 2.5, lineHeight: 1.6 }}>
                  {review.review}
                </Typography>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="caption" sx={{ color: '#60767a' }}>
                    {review.date} • {review.helpfulCount} found this helpful
                  </Typography>
                  {review.verifiedPurchase && (
                    <Chip
                      label="Verified User"
                      size="small"
                      sx={{ borderColor: '#b8dcda', color: '#075f66', bgcolor: '#e1f2f1', fontWeight: 600 }}
                      variant="outlined"
                    />
                  )}
                </Box>
              </Card>
            </Box>
          ))}
        </ReviewsContainer>
      </Container>
    </Box>
  );
}
