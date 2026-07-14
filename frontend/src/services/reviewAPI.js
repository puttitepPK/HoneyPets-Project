const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:3000'}/api`;

const getAuthToken = () => {
  return localStorage.getItem('token');
};

const reviewAPI = {
  async getReviews(serviceId, params = {}) {
    try {
      const queryParams = new URLSearchParams();
      if (params.sort) queryParams.append('sort', params.sort);
      if (params.filter) queryParams.append('filter', params.filter);
      if (params.page) queryParams.append('page', params.page);
      if (params.limit) queryParams.append('limit', params.limit);

      const url = `${API_URL}/reviews/${serviceId}?${queryParams.toString()}`;
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error('Failed to fetch reviews');
      }

      const data = await response.json();
      return data.data || {};
    } catch (error) {
      console.error('Error fetching reviews:', error);
      throw error;
    }
  },

  async createReview(serviceId, data) {
    try {
      const token = getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      const response = await fetch(`${API_URL}/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          serviceId,
          rating: data.rating,
          comment: data.comment
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to create review');
      }

      const result = await response.json();
      return result.data?.review;
    } catch (error) {
      console.error('Error creating review:', error);
      throw error;
    }
  },

  async updateReview(reviewId, data) {
    try {
      const token = getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      const response = await fetch(`${API_URL}/reviews/${reviewId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          rating: data.rating,
          comment: data.comment
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to update review');
      }

      const result = await response.json();
      return result.data?.review;
    } catch (error) {
      console.error('Error updating review:', error);
      throw error;
    }
  },

  async deleteReview(reviewId) {
    try {
      const token = getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      const response = await fetch(`${API_URL}/reviews/${reviewId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to delete review');
      }

      return true;
    } catch (error) {
      console.error('Error deleting review:', error);
      throw error;
    }
  },

  async markHelpful(reviewId) {
    try {
      const token = getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      const response = await fetch(`${API_URL}/reviews/${reviewId}/helpful`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to mark helpful');
      }

      const result = await response.json();
      return result.data;
    } catch (error) {
      console.error('Error marking helpful:', error);
      throw error;
    }
  },

  async reportReview(reviewId, reason) {
    try {
      const token = getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      const response = await fetch(`${API_URL}/reviews/${reviewId}/report`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ reason })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to report review');
      }

      const result = await response.json();
      return result.data;
    } catch (error) {
      console.error('Error reporting review:', error);
      throw error;
    }
  },

  async getReviewStats(serviceId) {
    try {
      const response = await fetch(`${API_URL}/reviews/stats/${serviceId}`);
      
      if (!response.ok) {
        throw new Error('Failed to fetch review stats');
      }

      const data = await response.json();
      return data.data || {};
    } catch (error) {
      console.error('Error fetching review stats:', error);
      throw error;
    }
  }
};

export default reviewAPI;
