import 'dotenv/config';
import { config } from './config.js';
import { createApp } from './app.js';

createApp().listen(config.port, () => {
  console.log(`DueIt API listening on http://localhost:${config.port}`);
});
