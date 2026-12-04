import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import authRoutes from './auth.js';
import userRoutes from './users.js';
import projectRoutes from './projects.js';
import { followUpRouter } from './tasks.js';
import { meetingsOverviewRouter } from './meetings.js';
import calendarRoutes from './calendar.js';
import invitationRoutes from './invitations.js';
import notificationRoutes from './notifications.js';

const api = Router();

api.use('/auth', authRoutes);

// Everything below needs a signed-in user.
api.use(requireAuth);
api.use('/users', userRoutes);
api.use('/projects', projectRoutes);
api.use('/tasks', followUpRouter);
api.use('/meetings', meetingsOverviewRouter);
api.use('/calendar', calendarRoutes);
api.use('/invitations', invitationRoutes);
api.use('/notifications', notificationRoutes);

export default api;
