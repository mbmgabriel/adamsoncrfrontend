import { API_REQUEST_BASE_URL } from '../constants/url';

export async function viewAttachment(path) {
  const viewer = window.open('', '_blank');
  if (!viewer) throw new Error('Allow pop-ups to view the attachment.');
  viewer.opener = null;
  let url;
  try {
    const response = await fetch(`${API_REQUEST_BASE_URL}${path}`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
    });
    if (!response.ok) throw new Error('The attachment could not be opened. Please try again.');
    url = URL.createObjectURL(await response.blob());
    viewer.location.replace(url);
    window.setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
  } catch (error) {
    if (url) URL.revokeObjectURL(url);
    viewer.close();
    throw error;
  }
}
