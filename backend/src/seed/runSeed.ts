import { ensureSeedIfEmpty } from './seedData.js';

ensureSeedIfEmpty()
  .then((seeded) => {
    if (!seeded) {
      console.log('Database already seeded. Skipping duplicate insert.');
    }
    process.exit(0);
  })
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
