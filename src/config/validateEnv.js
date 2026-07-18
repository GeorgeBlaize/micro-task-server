const REQUIRED_ENV_VARS = ['MONGODB_URI', 'ACCESS_TOKEN_SECRET', 'STRIPE_SECRET_KEY'];

export default function validateEnv() {
  const missing = REQUIRED_ENV_VARS.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    console.error(`Missing required environment variables: ${missing.join(', ')}`);
    process.exit(1);
  }
}
