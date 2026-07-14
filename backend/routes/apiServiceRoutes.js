const express = require("express");
const router = express.Router();
const { authenticateToken, authorizeRole } = require("../middleware/authMiddleware");
const Service = require('../models/Service');

// 1
router.get("/", async (req, res) => {
  try {
    const { category, isActive } = req.query;
    const filter = {};
    
    if (category) filter.category = category;
    if (isActive !== undefined) filter.isActive = isActive === 'true';
    
    const services = await Service.find(filter).sort({ category: 1, name: 1 });
    
    res.json({
      success: true,
      message: "Services retrieved successfully",
      data: { 
        services,
        total: services.length 
      }
    });
  } catch (error) {
    console.error('Error fetching services:', error);
    res.status(500).json({ 
      success: false, 
      message: "Failed to fetch services" 
    });
  }
});

// 2
router.get("/:id", async (req, res) => {
  try {
    const service = await Service.findById(req.params.id);
    
    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found"
      });
    }
    
    res.json({
      success: true,
      data: { service }
    });
  } catch (error) {
    console.error('Error fetching service:', error);
    res.status(500).json({ 
      success: false, 
      message: "Failed to fetch service" 
    });
  }
});

// 3
router.post("/", authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const { name, description, category, pricing, price, image } = req.body;
    
    // Validation
    if (!name || !description || !category) {
      return res.status(400).json({
        success: false,
        message: "กรุณากรอกข้อมูลให้ครบถ้วน"
      });
    }
    
    const service = new Service({
      name,
      description,
      category,
      pricing,
      price,
      image
    });
    
    await service.save();
    
    res.status(201).json({
      success: true,
      message: "Service created successfully",
      data: { service }
    });
  } catch (error) {
    console.error('Error creating service:', error);
    res.status(500).json({ 
      success: false, 
      message: "Failed to create service" 
    });
  }
});

// 4
router.put("/:id", authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const { name, description, category, pricing, price, image, isActive } = req.body;
    
    const service = await Service.findById(req.params.id);
    
    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found"
      });
    }
    
    // Update fields
    if (name !== undefined) service.name = name;
    if (description !== undefined) service.description = description;
    if (category !== undefined) service.category = category;
    if (pricing !== undefined) service.pricing = pricing;
    if (price !== undefined) service.price = price;
    if (image !== undefined) service.image = image;
    if (isActive !== undefined) service.isActive = isActive;
    
    await service.save();
    
    res.json({
      success: true,
      message: "Service updated successfully",
      data: { service }
    });
  } catch (error) {
    console.error('Error updating service:', error);
    res.status(500).json({ 
      success: false, 
      message: "Failed to update service" 
    });
  }
});

// 5
router.delete("/:id", authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const service = await Service.findById(req.params.id);
    
    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found"
      });
    }
    
    // Soft delete - set isActive to false
    service.isActive = false;
    await service.save();
    
    res.json({
      success: true,
      message: "Service deleted successfully"
    });
  } catch (error) {
    console.error('Error deleting service:', error);
    res.status(500).json({ 
      success: false, 
      message: "Failed to delete service" 
    });
  }
});

// 6
router.get("/boarding/prices", async (req, res) => {
  try {
    const boardingServices = await Service.find({ 
      category: 'boarding',
      isActive: true 
    });
    
    res.json({
      success: true,
      data: { services: boardingServices }
    });
  } catch (error) {
    console.error('Error fetching boarding prices:', error);
    res.status(500).json({ 
      success: false, 
      message: "Failed to fetch boarding prices" 
    });
  }
});

// 7
router.get("/addon/list", async (req, res) => {
  try {
    const { petType } = req.query;
    
    if (!petType || !['dog', 'cat'].includes(petType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid petType. Must be 'dog' or 'cat'"
      });
    }
    
    const addonServices = await Service.find({ 
      category: 'addon',
      isActive: true 
    });
    
    // Map services with pet-specific pricing
    const servicesWithPricing = addonServices.map(service => {
      const petTypeKey = petType === 'dog' ? 'dog' : 'cat';
      const pricing = service.pricing || {};
      const petPricing = pricing[petTypeKey] || {};
      
      return {
        _id: service._id,
        name: service.name,
        description: service.description,
        category: service.category,
        price: petPricing.daily || service.price || 0,
        fullPricing: service.pricing,
        image: service.image,
        isActive: service.isActive
      };
    });
    
    res.json({
      success: true,
      message: "Addon services retrieved successfully",
      data: { 
        services: servicesWithPricing,
        petType: petType,
        total: servicesWithPricing.length 
      }
    });
  } catch (error) {
    console.error('Error fetching addon services:', error);
    res.status(500).json({ 
      success: false, 
      message: "Failed to fetch addon services" 
    });
  }
});

module.exports = router;
