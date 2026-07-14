const swaggerUi = require('swagger-ui-express');
const YAML = require('yamljs');
const path = require('path');

// โหลดไฟล์ swagger.yaml
const swaggerDocument = YAML.load(path.join(__dirname, 'docs', 'swagger.yaml'));

module.exports = { swaggerUi, swaggerDocument };