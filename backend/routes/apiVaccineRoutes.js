const express = require('express');
const router = express.Router();
const VaccineType = require('../models/VaccineType');
const { authenticateToken, authorizeRole } = require('../middleware/authMiddleware');

// 1
router.get('/', async (req, res) => {
  try {
    const { species } = req.query;
    const filter = { isActive: true };

    if (species) {
      filter.$or = [{ species }, { species: 'all' }];
    }

    const vaccines = await VaccineType.find(filter).sort({ name: 1 });

    res.json({
      success: true,
      message: 'Vaccines retrieved successfully',
      data: {
        vaccines,
        total: vaccines.length,
      },
    });
  } catch (error) {
    console.error('Error fetching vaccines:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch vaccines',
    });
  }
});

// 2
router.get('/:id', async (req, res) => {
  try {
    const vaccine = await VaccineType.findById(req.params.id);

    if (!vaccine || !vaccine.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Vaccine not found',
      });
    }

    res.json({
      success: true,
      data: { vaccine },
    });
  } catch (error) {
    console.error('Error fetching vaccine:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch vaccine',
    });
  }
});

// 3
router.post('/', authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const { name, description, species } = req.body;

    if (!name || !species) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: name, species',
      });
    }

    const existing = await VaccineType.findOne({ name });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'Vaccine already exists',
      });
    }

    const vaccine = await VaccineType.create({
      name,
      description,
      species,
      price: 200,
    });

    res.status(201).json({
      success: true,
      message: 'Vaccine created successfully',
      data: { vaccine },
    });
  } catch (error) {
    console.error('Error creating vaccine:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create vaccine',
    });
  }
});

module.exports = router;
