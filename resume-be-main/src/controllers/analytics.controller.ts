import { Request, Response } from 'express';
import { AnalyticsService } from '../services/analytics.service';
import { User } from '../entities/User';

export class AnalyticsController {
  private analyticsService: AnalyticsService;

  constructor() {
    this.analyticsService = new AnalyticsService();
  }

  async getProposalStats(req: Request, res: Response) {
    try {
      const userId = (req.user as User).id;
      const userRole = (req.user as User).role
      const { startDate, endDate, groupBy } = req.query;

      if (!startDate || !endDate || !groupBy) {
        return res.status(400).json({ message: 'Start date, end date, and groupBy are required' });
      }

      if (!['day', 'week', 'month'].includes(groupBy as string)) {
        return res.status(400).json({ message: 'groupBy must be one of: day, week, month' });
      }

      let stats;
      const endDateTime = new Date(endDate as string);
      endDateTime.setHours(23, 59, 59, 999); // Set to end of day

      switch (groupBy) {
        case 'day':
          stats = await this.analyticsService.getProposalsByDay(
            userId,
            new Date(startDate as string),
            endDateTime
          );
          break;
        case 'week':
          stats = await this.analyticsService.getProposalsByWeek(
            userId,
            new Date(startDate as string),
            endDateTime
          );
          break;
        case 'month':
          stats = await this.analyticsService.getProposalsByCustomDuration(
            userId,
            new Date(startDate as string),
            endDateTime
          );
          break;
      }

      return res.json(stats);
    } catch (error) {
      console.error('Error getting proposal stats:', error);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }

  async getAllUsersStats(req: Request, res: Response) {
    try {
      const { startDate, endDate, groupBy } = req.query;

      if (!startDate || !endDate || !groupBy) {
        return res.status(400).json({ message: 'Start date, end date, and groupBy are required' });
      }

      if (!['day', 'week', 'month'].includes(groupBy as string)) {
        return res.status(400).json({ message: 'groupBy must be one of: day, week, month' });
      }

      const endDateTime = new Date(endDate as string);
      endDateTime.setHours(23, 59, 59, 999);

      const stats = await this.analyticsService.getAllUsersStats(
        new Date(startDate as string),
        endDateTime,
        groupBy as 'day' | 'week' | 'month'
      );

      return res.json(stats);
    } catch (error) {
      console.error('Error getting all users stats:', error);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }
} 