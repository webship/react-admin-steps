import { Admin, Resource } from 'react-admin';
import ArticleIcon from '@mui/icons-material/Article';
import ChatBubbleIcon from '@mui/icons-material/ChatBubble';
import PeopleIcon from '@mui/icons-material/People';
import { Layout } from './Layout';
import { dataProvider } from './dataProvider';
import { authProvider } from './authProvider';
import { i18nProvider } from './i18nProvider';
import { Dashboard } from './Dashboard';
import { PostCreate, PostEdit, PostList, PostShow } from './posts';
import { CommentCreate, CommentEdit, CommentList } from './comments';
import { AuthorCreate, AuthorEdit, AuthorList } from './authors';

// The test app of the step pack: three resources over the REST API of server/server.mjs, a session with roles, two
// languages, and the light and dark themes.
export const App = () => (
    <Admin
        title="Webship test admin"
        layout={Layout}
        dashboard={Dashboard}
        dataProvider={dataProvider}
        authProvider={authProvider}
        i18nProvider={i18nProvider}
        requireAuth
        disableTelemetry
    >
        <Resource name="posts" icon={ArticleIcon} list={PostList} edit={PostEdit} create={PostCreate} show={PostShow} recordRepresentation="title" />
        <Resource name="comments" icon={ChatBubbleIcon} list={CommentList} edit={CommentEdit} create={CommentCreate} recordRepresentation="author" />
        <Resource name="authors" icon={PeopleIcon} list={AuthorList} edit={AuthorEdit} create={AuthorCreate} recordRepresentation="name" />
    </Admin>
);
