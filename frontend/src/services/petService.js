// Pet API Service
const API_BASE_URL = 'http://localhost:3000/api';

// Helper function to get auth headers
const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };
};

// Get all pets for the logged-in user
export const getAllPets = async () => {
  try {
    const response = await fetch(`${API_BASE_URL}/pets`, {
      method: 'GET',
      headers: getAuthHeaders()
    });
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error fetching pets:', error);
    throw error;
  }
};

// Create a new pet
export const createPet = async (petData) => {
  try {
    const response = await fetch(`${API_BASE_URL}/pets`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(petData)
    });
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error creating pet:', error);
    throw error;
  }
};

// Update a pet
export const updatePet = async (petId, petData) => {
  try {
    const response = await fetch(`${API_BASE_URL}/pets/${petId}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(petData)
    });
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error updating pet:', error);
    throw error;
  }
};

// Delete a pet
export const deletePet = async (petId) => {
  try {
    const response = await fetch(`${API_BASE_URL}/pets/${petId}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error deleting pet:', error);
    throw error;
  }
};