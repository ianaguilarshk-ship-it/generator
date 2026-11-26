import { useState, useEffect } from 'react';
import {
    Container,
    Box,
    Typography,
    Paper,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Grid,
} from '@mui/material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { format, subDays, startOfDay, endOfDay } from 'date-fns';
import { toast } from 'react-toastify';

import { useAuthStore } from '../store/authStore';
import { analyticsAPI } from '../services/api';
import ProposalChart from '../components/analytics/ProposalChart';
import UserStatsChart from '../components/analytics/UserStatsChart';

interface ChartData {
    labels: string[];
    datasets: {
        label: string;
        data: number[];
        backgroundColor: string;
    }[];
}
const initialChartData: ChartData = {
    labels: [],
    datasets: [{
        label: 'Proposals',
        data: [],
        backgroundColor: 'rgba(75, 192, 192, 0.6)',
    }],
};

const Analytics = () => {
    const user = useAuthStore((state) => state.user);
    const isAdmin = user?.role === 'admin';

    console.log(user, "----- 55")

    const [dateRange, setDateRange] = useState({
        startDate: startOfDay(subDays(new Date(), 30)),
        endDate: endOfDay(new Date()),
    });
    const [groupBy, setGroupBy] = useState<'day' | 'week' | 'month'>('day');
    const [proposalData, setProposalData] = useState<ChartData>(initialChartData);
    const [userStatsData, setUserStatsData] = useState<ChartData>({
        ...initialChartData,
        datasets: [{
            label: 'Users',
            data: [],
            backgroundColor: 'rgba(153, 102, 255, 0.6)',
        }],
    });
    const [loading, setLoading] = useState(false);

    const fetchData = async () => {
        setLoading(true);
        try {
            const params = {
                startDate: format(dateRange.startDate, 'yyyy-MM-dd'),
                endDate: format(dateRange.endDate, 'yyyy-MM-dd'),
                groupBy,
            };

            const [proposalStats, userStats] = await Promise.all([
                analyticsAPI.getProposalStats(params),
                isAdmin ? analyticsAPI.getAllUsersStats(params) : null,
            ]);

            // Transform proposal data
            setProposalData({
                labels: proposalStats?.map((item: any) => item.date),
                datasets: [{
                    label: `${user?.firstName} ${user?.lastName}`,
                    data: proposalStats?.map((item: any) => item.count),
                    backgroundColor: 'rgba(75, 192, 192, 0.6)'
                }]
            });

            console.log(isAdmin, ' ---- admin ----')
            // Transform user stats data if admin
            if (isAdmin && userStats) {
                console.log(userStats, ' ---- 9 7-----');
                const userStatsData = userStats;
                
                // Get all unique dates
                const allDates = Array.from(
                    new Set(
                        userStatsData.flatMap((user:any) => user?.stats?.map((stat: any) => stat?.date || ''))
                    )
                ).sort() as string[];

                // Create datasets for each user
                const datasets = userStatsData.map((user: any, index: number) => {
                    // Create a map of date to count for this user
                    const dateCountMap = new Map(
                        user.stats.map((stat: any) => [stat.date, stat.count])
                    );

                    // Generate data array with 0 for dates without stats
                    const data = allDates.map(date => dateCountMap.get(date) || 0);

                    // Generate a unique color for each user
                    const hue = (index * 137.5) % 360; // Golden angle approximation
                    const backgroundColor = `hsla(${hue}, 70%, 60%, 0.6)`;

                    return {
                        label: user.userName,
                        data,
                        backgroundColor,
                    };
                });

                console.log(allDates, " --- admin label -----")

                setUserStatsData({
                    labels: allDates,
                    datasets,
                });
            }
        } catch (error: any) {
            toast.error(error.response?.data?.error || 'Failed to fetch analytics data');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [dateRange, groupBy]);

    return (
        <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
            <Grid container spacing={3}>
                <Grid item xs={12}>
                    <Paper sx={{ p: 2, display: 'flex', flexDirection: 'column' }}>
                        <Typography variant="h6" gutterBottom>
                            Analytics Dashboard
                        </Typography>
                        <Box sx={{ mb: 3 }}>
                            <Grid container spacing={2} alignItems="center">
                                <Grid item xs={12} sm={4}>
                                    <LocalizationProvider dateAdapter={AdapterDateFns}>
                                        <DatePicker
                                            label="Start Date"
                                            value={dateRange.startDate}
                                            onChange={(newValue) =>
                                                setDateRange((prev) => ({ ...prev, startDate: newValue || prev.startDate }))
                                            }
                                            slotProps={{ textField: { fullWidth: true } }}
                                        />
                                    </LocalizationProvider>
                                </Grid>
                                <Grid item xs={12} sm={4}>
                                    <LocalizationProvider dateAdapter={AdapterDateFns}>
                                        <DatePicker
                                            label="End Date"
                                            value={dateRange.endDate}
                                            onChange={(newValue) =>
                                                setDateRange((prev) => ({ ...prev, endDate: newValue || prev.endDate }))
                                            }
                                            slotProps={{ textField: { fullWidth: true } }}
                                        />
                                    </LocalizationProvider>
                                </Grid>
                                <Grid item xs={12} sm={4}>
                                    <FormControl fullWidth>
                                        <InputLabel>Group By</InputLabel>
                                        <Select
                                            value={groupBy}
                                            label="Group By"
                                            onChange={(e) => setGroupBy(e.target.value as 'day' | 'week' | 'month')}
                                        >
                                            <MenuItem value="day">Daily</MenuItem>
                                            <MenuItem value="week">Weekly</MenuItem>
                                            <MenuItem value="month">Monthly</MenuItem>
                                        </Select>
                                    </FormControl>
                                </Grid>
                            </Grid>
                        </Box>
                    </Paper>
                </Grid>

                <Grid item xs={12}>
                    <Paper sx={{ p: 2, display: 'flex', flexDirection: 'column' }}>
                        <Typography variant="h6" gutterBottom>
                            Proposal Statistics
                        </Typography>
                        <ProposalChart data={proposalData} loading={loading} />
                    </Paper>
                </Grid>

                {isAdmin && (
                    <Grid item xs={12}>
                        <Paper sx={{ p: 2, display: 'flex', flexDirection: 'column' }}>
                            <Typography variant="h6" gutterBottom>
                                User Statistics
                            </Typography>
                            <UserStatsChart data={userStatsData} loading={loading} />
                        </Paper>
                    </Grid>
                )}
            </Grid>
        </Container>
    );
};

export default Analytics; 