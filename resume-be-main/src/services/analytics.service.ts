import { Between, Repository } from 'typeorm';
import { Resume } from '../entities/Resume';
import { User } from '../entities/User';
import { AppDataSource } from '../data-source';

export class AnalyticsService {
  private resumeRepository: Repository<Resume>;
  private userRepository: Repository<User>;

  constructor() {
    this.resumeRepository = AppDataSource.getRepository(Resume);
    this.userRepository = AppDataSource.getRepository(User);
  }

  async getProposalsByDay(userId: string, startDate: Date, endDate: Date) {
    console.log(userId, startDate, endDate)
    const proposals = await this.resumeRepository.find({
      where: [
        {
          createdAt: Between(startDate, endDate),
          user: { id: userId }
        }
      ],
      relations: ['user'],
      order: {
        createdAt: 'ASC'
      }
    });

    // Group by day
    const dailyStats = proposals.reduce((acc: any, proposal) => {
      const date = proposal.createdAt.toISOString().split('T')[0];
      acc[date] = (acc[date] || 0) + 1;
      return acc;
    }, {});

    return Object.entries(dailyStats).map(([date, count]) => ({
      date,
      count
    }));
  }

  async getProposalsByWeek(userId: string, startDate: Date, endDate: Date) {
    const proposals = await this.resumeRepository.find({
      where: [
        {
          createdAt: Between(startDate, endDate),
          user: { id: userId }
        }
      ],
      relations: ['user'],
      order: {
        createdAt: 'ASC'
      }
    });

    // Group by week
    const weeklyStats = proposals.reduce((acc: any, proposal) => {
      const date = new Date(proposal.createdAt);
      const weekStart = new Date(date);
      weekStart.setDate(date.getDate() - date.getDay()); // Start of week (Sunday)
      const weekKey = weekStart.toISOString().split('T')[0];
      
      acc[weekKey] = (acc[weekKey] || 0) + 1;
      return acc;
    }, {});

    return Object.entries(weeklyStats).map(([weekStart, count]) => ({
      date: weekStart,
      count
    }));
  }

  async getProposalsByCustomDuration(userId: string, startDate: Date, endDate: Date) {
    const proposals = await this.resumeRepository.find({
      where: [
        {
          createdAt: Between(startDate, endDate),
          user: { id: userId }
        }
      ],
      relations: ['user'],
      order: {
        createdAt: 'ASC'
      }
    });

    return proposals.map(proposal => ({
      date: proposal.createdAt.toISOString(),
      count: 1
    }));
  }

  async getAllUsersStats(startDate: Date, endDate: Date, groupBy: 'day' | 'week' | 'month') {
    const proposals = await this.resumeRepository.find({
      where: {
        createdAt: Between(startDate, endDate)
      },
      relations: ['user'],
      order: {
        createdAt: 'ASC'
      }
    });

    // Group by user and date
    const userStats = proposals.reduce((acc: any, proposal) => {
      const userId = proposal.user.id;
      let dateKey: string;

      switch (groupBy) {
        case 'day':
          dateKey = proposal.createdAt.toISOString().split('T')[0];
          break;
        case 'week':
          const date = new Date(proposal.createdAt);
          const weekStart = new Date(date);
          weekStart.setDate(date.getDate() - date.getDay());
          dateKey = weekStart.toISOString().split('T')[0];
          break;
        case 'month':
          dateKey = proposal.createdAt.toISOString().slice(0, 7); // YYYY-MM
          break;
      }
      
      if (!acc[userId]) {
        acc[userId] = {
          userId,
          userName: `${proposal.user.firstName} ${proposal.user.lastName}`,
          stats: {}
        };
      }
      
      acc[userId].stats[dateKey] = (acc[userId].stats[dateKey] || 0) + 1;
      return acc;
    }, {});

    return Object.values(userStats).map((userData: any) => ({
      userId: userData.userId,
      userName: userData.userName,
      stats: Object.entries(userData.stats).map(([date, count]) => ({
        date,
        count
      }))
    }));
  }
} 