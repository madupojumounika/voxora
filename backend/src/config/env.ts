import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/k12_debate_studio',
  jwtSecret: process.env.JWT_SECRET || 'k12-studio-dev-jwt-secret-change-in-prod-2026',
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:3000',
  openAiApiKey: process.env.OPENAI_API_KEY || '',
  openAiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
};
