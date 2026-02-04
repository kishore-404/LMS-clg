import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import User from "../models/User.js";

dotenv.config();

/* ==========================================
   Admin Seeder
========================================== */
const seedAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("✅ MongoDB Connected for Seeding");

    // Check if admin already exists
    const existingAdmin = await User.findOne({
      email: "kishores.developer@gmail.com",
    });

    if (existingAdmin) {
      console.log("⚠️ Admin already exists");
      process.exit(0);
    }

    // Hash password
    const hashedPassword = await bcrypt.hash("Kishore23", 10);

    // Create admin
    const adminUser = new User({
      user_id: "Admin001",
      name: "Super Admin",
      email: "kishores.developer@gmail.com",
      password_hash: hashedPassword,
      role: "admin",
      phone_number: "9500041579",
    });

    await adminUser.save();

    console.log("🎉 Admin created successfully!");
    console.log(`👤 User ID: ${adminUser.user_id}`);
    console.log(`🔢 Numeric ID: ${adminUser.numeric_id}`);

    process.exit(0);
  } catch (error) {
    console.error("❌ Error seeding admin:", error);
    process.exit(1);
  }
};

seedAdmin();
