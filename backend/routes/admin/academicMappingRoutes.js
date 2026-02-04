import express from "express";
import { 
  getMappings, 
  createMapping, 
    updateMapping,
  deleteMapping 
} from "../../controllers/admin/academicMappingController.js";

const router = express.Router();

// Base path: /api/academic-mappings
router.get("/", getMappings);
router.post("/", createMapping);
router.put("/:id", updateMapping);
router.delete("/:id", deleteMapping);

export default router;