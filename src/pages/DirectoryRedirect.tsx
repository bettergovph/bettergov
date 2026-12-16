import { FC } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { directoryHref } from '../lib/directory';

/**
 * /directory/:slug is not a page, but the home page search used to link
 * there, so those links are out in bookmarks and shares. Send each one to
 * the entry's directory page, or to a search for its name.
 */
const DirectoryRedirect: FC = () => {
  const { slug = '' } = useParams();
  const to =
    directoryHref(slug) ??
    `/search?q=${encodeURIComponent(slug.replace(/-/g, ' ').trim())}`;
  return <Navigate to={to} replace />;
};

export default DirectoryRedirect;
