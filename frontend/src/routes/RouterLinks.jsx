import { Routes, Route } from 'react-router-dom';
import Sidebar from '../navigation/SideBar';
import Dashboard from '../pages/dashboard/Dashboard';
import PageNotFound from '../PageNotFound';

const RouterLinks = () => (
    <Routes>
        <Route path="/" element={<Sidebar component={<Dashboard />} />} />
        <Route path="*" element={<PageNotFound />} />
    </Routes>
);

export default RouterLinks;
