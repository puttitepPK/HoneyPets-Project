const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:3000'}/api`;

const getAuthToken = () => {
  return localStorage.getItem('token');
};

const authAPI = {
  async uploadAvatar(avatarBase64) {
    try {
      const token = getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      const response = await fetch(`${API_URL}/auth/upload-avatar`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ avatar: avatarBase64 })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to upload avatar');
      }

      const result = await response.json();
      return result.data?.user;
    } catch (error) {
      console.error('Error uploading avatar:', error);
      throw error;
    }
  }
};

export default authAPI;
