import { Card, CardContent, CardHeader, Typography } from '@mui/material';
import { useGetIdentity, useGetList } from 'react-admin';

export const Dashboard = () => {
    const { identity } = useGetIdentity();
    const { total, isPending } = useGetList('posts', { pagination: { page: 1, perPage: 1 } });
    return (
        <Card sx={{ mt: 2 }}>
            <CardHeader title="Welcome to the Webship test admin" />
            <CardContent>
                <Typography>Signed in as {identity?.fullName ?? '…'}.</Typography>
                <Typography className="post-count">
                    {isPending ? 'Counting the posts…' : `${total} posts`}
                </Typography>
            </CardContent>
        </Card>
    );
};
