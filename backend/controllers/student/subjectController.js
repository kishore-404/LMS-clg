// CHANGE THIS LINE: Import as 'User' to match the code below
import User from '../../models/User.js'; 
import Subject from '../../models/Subject.js';
import AcademicMapping from '../../models/AcademicMapping.js';

// @desc    Get all subjects available to students
// @route   GET /api/student/subjects
export const getStudentSubjects = async (req, res) => {
  try {
    const studentId = req.user._id;

    // Now 'User' is defined because we imported it correctly above
    const student = await User.findById(studentId);

    if (!student || !student.course) {
      return res.status(400).json({ message: "Student is not enrolled in any course." });
    }

    // 2. Find Academic Mappings based on COURSE only
    const mappings = await AcademicMapping.find({ 
      course: student.course 
    });

    if (!mappings || mappings.length === 0) {
      return res.json([]); 
    }

    // 3. Extract Subject IDs from the mappings
    const subjectIds = mappings.map(mapping => mapping.subject);

    // 4. Fetch the actual Subjects details
    const subjects = await Subject.find({ 
      _id: { $in: subjectIds } 
    })
    .select('-__v -createdAt -updatedAt')
    .sort({ title: 1 });

    res.json(subjects);

  } catch (error) {
    console.error("Student Get Subjects Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

// ... keep getSubjectDetails as is
export const getSubjectDetails = async (req, res) => {
  const { id } = req.params; 

  try {
    const subject = await Subject.findOne({ subject_id: id }).select('-__v');

    if (!subject) {
      return res.status(404).json({ message: "Subject not found" });
    }

    res.json(subject);
  } catch (error) {
    console.error("Student Get Subject Detail Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};