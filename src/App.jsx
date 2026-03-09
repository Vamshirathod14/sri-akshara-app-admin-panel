import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import './App.css';

const API_BASE = 'https://akshara-app-backend.onrender.com/api';

const AdminPanel = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [events, setEvents] = useState([]);
  const [timetables, setTimetables] = useState([]);
  const [examTimetables, setExamTimetables] = useState([]);
  const [students, setStudents] = useState([]);
  const [users, setUsers] = useState([]);
  const [reportHistory, setReportHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [initLoading, setInitLoading] = useState(false);
  const [initMessage, setInitMessage] = useState('');
  const [serverStatus, setServerStatus] = useState(null);
  
  const [selectedClass, setSelectedClass] = useState('');
  const [loginForm, setLoginForm] = useState({ mobile: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Fee Management States
  const [simpleFeeStudents, setSimpleFeeStudents] = useState([]);
  const [selectedSimpleFeeClass, setSelectedSimpleFeeClass] = useState(() => {
    const saved = localStorage.getItem('selectedFeeClass');
    return saved || '';
  });
  const [selectedSimpleFeeStudent, setSelectedSimpleFeeStudent] = useState(null);
  const [showTotalModal, setShowTotalModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [simplePaymentHistory, setSimplePaymentHistory] = useState([]);
  const [totalAmountInput, setTotalAmountInput] = useState('');
  const [paymentInput, setPaymentInput] = useState({
    amount: '',
    mode: 'Cash',
    remarks: ''
  });
  const [feeLoading, setFeeLoading] = useState(false);
  const [lastLoadedClass, setLastLoadedClass] = useState('');

  // Form States
  const [userForm, setUserForm] = useState({
    name: '',
    mobile: '',
    password: '',
    role: 'incharge',
    assignedClass: ''
  });

  const [eventForm, setEventForm] = useState({ 
    title: '', 
    description: '', 
    date: '', 
    time: '',
    image: null 
  });

  const [imagePreview, setImagePreview] = useState(null);
  
  const [timetableForm, setTimetableForm] = useState({ class: '', day: '', periods: [{ subject: '', time: '', teacher: '' }] });
  const [examTimetableForm, setExamTimetableForm] = useState({
    examName: '',
    class: '',
    startDate: '',
    endDate: '',
    examType: '',
    subjects: []
  });
  
  const [csvFile, setCsvFile] = useState(null);
  const [uploadStatus, setUploadStatus] = useState('');
  const [examSubjectForm, setExamSubjectForm] = useState({
    subject: '',
    date: '',
    time: '',
    maxMarks: 100,
    passMarks: 35
  });

  const [historyFilters, setHistoryFilters] = useState({
    module: '',
    action: '',
    startDate: '',
    endDate: ''
  });

  const [selectedEventImage, setSelectedEventImage] = useState(null);
  const [showEventImageDialog, setShowEventImageDialog] = useState(false);
  const [selectedEventForImage, setSelectedEventForImage] = useState(null);

  // Check server health on mount
  useEffect(() => {
    checkServerHealth();
  }, []);

  // Check for existing session on mount
  useEffect(() => {
    const token = localStorage.getItem('adminToken');
    const savedUser = localStorage.getItem('adminUser');

    if (token && savedUser) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      setUser(JSON.parse(savedUser));
      setIsAuthenticated(true);
      toast.success('Welcome back!');
    }
  }, []);

  // Load data when authenticated
  useEffect(() => {
    if (isAuthenticated) {
      loadInitialData();
      loadUsers();
      loadReportHistory();
    }
  }, [isAuthenticated]);

  // Load fee data function
  const loadSimpleFeeStudents = useCallback(async (className) => {
    if (!className) {
      console.log('No class selected');
      return;
    }
    
    setFeeLoading(true);
    try {
      console.log('Loading fee data for class:', className);
      const response = await axios.get(`${API_BASE}/simple-fee/students/${className}`);
      console.log('Raw API response:', response.data);
      
      if (response.data && Array.isArray(response.data)) {
        console.log('Fee data loaded:', response.data.length, 'students');
        
        // Count students with records
        const studentsWithRecords = response.data.filter(s => s.totalAmount > 0);
        console.log('Students with fee records:', studentsWithRecords.length);
        
        if (studentsWithRecords.length > 0) {
          console.log('Sample student with record:', studentsWithRecords[0]);
        }
        
        setSimpleFeeStudents([...response.data]); // Create new array to ensure re-render
        setLastLoadedClass(className);
        toast.success(`Loaded ${response.data.length} students`);
      } else {
        console.error('Invalid response data format:', response.data);
        setSimpleFeeStudents([]);
        toast.warning('No students found in this class');
      }
    } catch (error) {
      console.error('Error loading fee data:', error);
      toast.error('Error loading fee data: ' + (error.response?.data?.message || error.message));
    } finally {
      setFeeLoading(false);
    }
  }, []);

  // Load fee data when class changes
  useEffect(() => {
    if (isAuthenticated && selectedSimpleFeeClass) {
      console.log('Class changed to:', selectedSimpleFeeClass);
      loadSimpleFeeStudents(selectedSimpleFeeClass);
      localStorage.setItem('selectedFeeClass', selectedSimpleFeeClass);
    }
  }, [selectedSimpleFeeClass, isAuthenticated, loadSimpleFeeStudents]);

  // Load fee data when tab becomes active
  useEffect(() => {
    if (isAuthenticated && activeTab === 'simple-fee' && selectedSimpleFeeClass) {
      if (lastLoadedClass !== selectedSimpleFeeClass || simpleFeeStudents.length === 0) {
        console.log('Fee tab activated, loading data for class:', selectedSimpleFeeClass);
        loadSimpleFeeStudents(selectedSimpleFeeClass);
      } else {
        console.log('Fee tab activated, using cached data for class:', selectedSimpleFeeClass);
      }
    }
  }, [activeTab, isAuthenticated, selectedSimpleFeeClass, lastLoadedClass, simpleFeeStudents.length, loadSimpleFeeStudents]);

  const checkServerHealth = async () => {
    try {
      const response = await axios.get(`${API_BASE}/health`);
      setServerStatus(response.data);
    } catch (error) {
      setServerStatus({ status: 'ERROR', message: 'Server not reachable' });
    }
  };

  const initializeDatabase = async () => {
    if (!window.confirm('This will create sample admin, incharge and student data. Continue?')) {
      return;
    }

    setInitLoading(true);
    setInitMessage('');

    try {
      const response = await axios.post(`${API_BASE}/init`);
      setInitMessage('✅ Database initialized successfully!');
      
      setLoginForm({
        mobile: '9999999999',
        password: 'admin123'
      });
      
      toast.success('Database initialized successfully!');
      toast.info('Admin: 9999999999 / admin123');
    } catch (error) {
      setInitMessage('❌ Failed to initialize database: ' + (error.response?.data?.message || error.message));
      toast.error('Failed to initialize database');
    } finally {
      setInitLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);

    if (!loginForm.mobile || !loginForm.password) {
      setLoginError('Please enter both mobile and password');
      toast.error('Please enter both mobile and password');
      setLoginLoading(false);
      return;
    }

    try {
      const response = await axios.post(`${API_BASE}/auth/login`, {
        mobile: loginForm.mobile.trim(),
        password: loginForm.password
      });

      const { token, user } = response.data;

      if (user.role !== 'admin') {
        throw new Error('Access denied. Only admins can login here.');
      }

      localStorage.setItem('adminToken', token);
      localStorage.setItem('adminUser', JSON.stringify(user));
      
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;

      setUser(user);
      setIsAuthenticated(true);
      toast.success(`Welcome back, ${user.name}!`);
    } catch (error) {
      if (error.response) {
        if (error.response.status === 400) {
          setLoginError('Invalid credentials. Please check your mobile and password.');
          toast.error('Invalid credentials');
        } else if (error.response.status === 401) {
          setLoginError('Unauthorized. Please check your credentials.');
          toast.error('Unauthorized');
        } else if (error.response.status === 403) {
          setLoginError('Access denied. You do not have permission to access this panel.');
          toast.error('Access denied');
        } else if (error.response.status === 404) {
          setLoginError('User not found. Please initialize database first.');
          toast.error('User not found');
        } else {
          setLoginError(error.response.data?.message || 'Login failed. Please try again.');
          toast.error('Login failed');
        }
      } else if (error.request) {
        setLoginError('Cannot connect to server. Please check if server is running.');
        toast.error('Server not reachable');
      } else {
        setLoginError(error.message || 'An unexpected error occurred.');
        toast.error('An unexpected error occurred');
      }
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminUser');
    delete axios.defaults.headers.common['Authorization'];
    setUser(null);
    setIsAuthenticated(false);
    toast.info('Logged out successfully');
  };

  const loadInitialData = async () => {
    setLoading(true);
    try {
      const [eventsRes, studentsRes, examTimetablesRes] = await Promise.all([
        axios.get(`${API_BASE}/events`).catch(err => ({ data: [] })),
        axios.get(`${API_BASE}/students`).catch(err => ({ data: [] })),
        axios.get(`${API_BASE}/exam-timetable`).catch(err => ({ data: [] }))
      ]);
      setEvents(eventsRes.data || []);
      setStudents(studentsRes.data || []);
      setExamTimetables(examTimetablesRes.data || []);
    } catch (error) {
      console.error('Error loading data:', error);
      toast.error('Error loading data');
    } finally {
      setLoading(false);
    }
  };

  const loadUsers = async () => {
    try {
      const response = await axios.get(`${API_BASE}/users`).catch(err => ({ data: [] }));
      setUsers(response.data || []);
    } catch (error) {
      console.error('Error loading users:', error);
      toast.error('Error loading users');
    }
  };

  const loadReportHistory = async () => {
    try {
      const params = new URLSearchParams();
      if (historyFilters.module) params.append('module', historyFilters.module);
      if (historyFilters.action) params.append('action', historyFilters.action);
      if (historyFilters.startDate) params.append('startDate', historyFilters.startDate);
      if (historyFilters.endDate) params.append('endDate', historyFilters.endDate);
      
      const response = await axios.get(`${API_BASE}/report-history?${params}`).catch(err => ({ data: [] }));
      setReportHistory(response.data || []);
    } catch (error) {
      console.error('Error loading report history:', error);
      toast.error('Error loading report history');
    }
  };

  const createUser = async () => {
    if (!userForm.name || !userForm.mobile || !userForm.password) {
      toast.error('Please fill all required fields');
      return;
    }

    if (userForm.role === 'incharge' && !userForm.assignedClass) {
      toast.error('Please select assigned class for incharge');
      return;
    }

    try {
      await axios.post(`${API_BASE}/auth/create-user`, userForm);
      toast.success('User created successfully!');
      setUserForm({ name: '', mobile: '', password: '', role: 'incharge', assignedClass: '' });
      loadUsers();
    } catch (error) {
      toast.error('Error creating user: ' + (error.response?.data?.message || error.message));
    }
  };

  const deleteUser = async (userId) => {
    if (!window.confirm('Are you sure you want to delete this user?')) return;

    try {
      await axios.delete(`${API_BASE}/users/${userId}`);
      toast.success('User deleted successfully!');
      loadUsers();
    } catch (error) {
      toast.error('Error deleting user: ' + (error.response?.data?.message || error.message));
    }
  };

  const handleCsvUpload = async () => {
    if (!csvFile) {
      toast.error('Please select a CSV file');
      return;
    }

    const formData = new FormData();
    formData.append('file', csvFile);

    try {
      setUploadStatus('Uploading...');
      const response = await axios.post(`${API_BASE}/students/bulk-upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      setUploadStatus(`Upload completed! Saved: ${response.data.saved}, Errors: ${response.data.errors.length}`);
      
      if (response.data.errors.length > 0) {
        toast.warning(`Upload completed with ${response.data.errors.length} errors`);
      } else {
        toast.success('All students uploaded successfully!');
      }
      
      loadInitialData();
      setCsvFile(null);
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message;
      setUploadStatus(`Upload failed: ${errorMessage}`);
      toast.error('Error uploading CSV: ' + errorMessage);
    }
  };

  const addManualStudent = async () => {
    const name = prompt('Enter student name:');
    if (!name) return;

    const admissionNumber = prompt('Enter admission number:');
    if (!admissionNumber) return;

    const mobile = prompt('Enter mobile number:');
    if (!mobile || mobile.length !== 10) {
      toast.error('Valid 10-digit mobile number is required');
      return;
    }

    const studentClass = prompt('Enter class (8th/9th/10th):');
    if (!studentClass || !['8th', '9th', '10th'].includes(studentClass)) {
      toast.error('Class must be 8th, 9th, or 10th');
      return;
    }

    const parentMobile = prompt('Enter parent mobile (optional):');
    const address = prompt('Enter address (optional):');

    try {
      await axios.post(`${API_BASE}/students`, {
        name: name.trim(),
        admissionNumber: admissionNumber.trim(),
        mobile: mobile.trim(),
        class: studentClass,
        parentMobile: parentMobile?.trim(),
        address: address?.trim()
      });
      toast.success('Student added successfully!');
      loadInitialData();
    } catch (error) {
      toast.error('Error adding student: ' + (error.response?.data?.message || error.message));
    }
  };

  const deleteStudent = async (studentId) => {
    if (window.confirm('Are you sure you want to delete this student?')) {
      try {
        await axios.delete(`${API_BASE}/students/${studentId}`);
        toast.success('Student deleted successfully!');
        loadInitialData();
      } catch (error) {
        toast.error('Error deleting student: ' + (error.response?.data?.message || error.message));
      }
    }
  };

  // Fee Management Functions
  const refreshFeeData = () => {
    if (selectedSimpleFeeClass) {
      console.log('Manually refreshing fee data');
      loadSimpleFeeStudents(selectedSimpleFeeClass);
      toast.info('Refreshing fee data...');
    } else {
      toast.error('Please select a class first');
    }
  };

  const updateStudentTotalFee = async () => {
    if (!totalAmountInput || parseFloat(totalAmountInput) <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }
    
    try {
      const response = await axios.post(`${API_BASE}/simple-fee/set-total`, {
        studentId: selectedSimpleFeeStudent.studentId,
        studentName: selectedSimpleFeeStudent.name,
        className: selectedSimpleFeeStudent.className,
        totalAmount: parseFloat(totalAmountInput)
      });
      
      toast.success('Total fee updated successfully!');
      setShowTotalModal(false);
      setTotalAmountInput('');
      
      // Update the specific student in the list
      setSimpleFeeStudents(prevStudents => 
        prevStudents.map(student => 
          student.studentId === selectedSimpleFeeStudent.studentId 
            ? { 
                ...student, 
                totalAmount: response.data.totalAmount,
                paidAmount: response.data.paidAmount,
                balanceAmount: response.data.balanceAmount,
                hasRecord: true
              }
            : student
        )
      );
      
      // Refresh data after a short delay
      setTimeout(() => {
        loadSimpleFeeStudents(selectedSimpleFeeClass);
      }, 500);
    } catch (error) {
      toast.error('Error updating total fee: ' + (error.response?.data?.message || error.message));
    }
  };

  const recordSimplePayment = async () => {
    if (!paymentInput.amount || parseFloat(paymentInput.amount) <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }
    
    if (parseFloat(paymentInput.amount) > selectedSimpleFeeStudent.balanceAmount) {
      toast.error(`Payment amount cannot exceed balance amount (₹${selectedSimpleFeeStudent.balanceAmount})`);
      return;
    }
    
    try {
      const response = await axios.post(`${API_BASE}/simple-fee/payment`, {
        studentId: selectedSimpleFeeStudent.studentId,
        studentName: selectedSimpleFeeStudent.name,
        className: selectedSimpleFeeStudent.className,
        amount: parseFloat(paymentInput.amount),
        paymentMode: paymentInput.mode,
        remarks: paymentInput.remarks
      });
      
      toast.success('Payment recorded successfully!');
      setShowPaymentModal(false);
      setPaymentInput({ amount: '', mode: 'Cash', remarks: '' });
      
      // Update the specific student in the list
      setSimpleFeeStudents(prevStudents => 
        prevStudents.map(student => 
          student.studentId === selectedSimpleFeeStudent.studentId 
            ? { 
                ...student, 
                totalAmount: response.data.totalAmount,
                paidAmount: response.data.paidAmount,
                balanceAmount: response.data.balanceAmount,
                lastPaymentDate: new Date().toISOString()
              }
            : student
        )
      );
      
      // Refresh data after a short delay
      setTimeout(() => {
        loadSimpleFeeStudents(selectedSimpleFeeClass);
      }, 500);
    } catch (error) {
      toast.error('Error recording payment: ' + (error.response?.data?.message || error.message));
    }
  };

  const viewSimplePaymentHistory = async (studentId) => {
    try {
      const response = await axios.get(`${API_BASE}/simple-fee/history/${studentId}`);
      setSimplePaymentHistory(response.data);
      setShowHistoryModal(true);
    } catch (error) {
      toast.error('Error loading payment history: ' + (error.response?.data?.message || error.message));
    }
  };

  // Debug function to check all fee records
  const debugFeeRecords = async () => {
    try {
      console.log('Current simpleFeeStudents state:', simpleFeeStudents);
      console.log('Selected class:', selectedSimpleFeeClass);
      
      const response = await axios.get(`${API_BASE}/simple-fee/debug/all`);
      console.log('All fee records in database:', response.data);
      
      if (selectedSimpleFeeClass) {
        const classResponse = await axios.get(`${API_BASE}/simple-fee/students/${selectedSimpleFeeClass}`);
        console.log(`Current data for class ${selectedSimpleFeeClass}:`, classResponse.data);
      }
      
      toast.info(`Found ${response.data.length} fee records. Check console for details.`);
    } catch (error) {
      console.error('Debug error:', error);
      toast.error('Debug error: ' + error.message);
    }
  };

  // Handle event image change
  const handleEventImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setEventForm({...eventForm, image: file});
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const addEvent = async () => {
    if (!eventForm.title || !eventForm.date || !eventForm.time) {
      toast.error('Please fill all required fields');
      return;
    }

    const formData = new FormData();
    formData.append('title', eventForm.title);
    formData.append('description', eventForm.description || '');
    formData.append('date', eventForm.date);
    formData.append('time', eventForm.time);
    
    if (eventForm.image) {
      formData.append('image', eventForm.image);
    }

    try {
      const response = await axios.post(`${API_BASE}/events`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      setEvents([...events, response.data]);
      setEventForm({ title: '', description: '', date: '', time: '', image: null });
      setImagePreview(null);
      toast.success('Event added successfully!');
    } catch (error) {
      toast.error('Error adding event: ' + (error.response?.data?.message || error.message));
    }
  };

  const deleteEvent = async (eventId) => {
    if (window.confirm('Are you sure you want to delete this event?')) {
      try {
        await axios.delete(`${API_BASE}/events/${eventId}`);
        setEvents(events.filter(event => event._id !== eventId));
        toast.success('Event deleted successfully!');
      } catch (error) {
        toast.error('Error deleting event: ' + (error.response?.data?.message || error.message));
      }
    }
  };

  const updateEventImage = async (eventId) => {
    if (!selectedEventImage) {
      toast.error('Please select an image');
      return;
    }

    const formData = new FormData();
    formData.append('image', selectedEventImage);

    try {
      const response = await axios.put(`${API_BASE}/events/${eventId}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      setEvents(events.map(event => 
        event._id === eventId ? response.data : event
      ));
      
      setShowEventImageDialog(false);
      setSelectedEventImage(null);
      setSelectedEventForImage(null);
      toast.success('Event image updated successfully!');
    } catch (error) {
      toast.error('Error updating event image: ' + (error.response?.data?.message || error.message));
    }
  };

  const showUploadImageDialog = (event) => {
    setSelectedEventForImage(event);
    setShowEventImageDialog(true);
  };

  const addTimetable = async () => {
    if (!timetableForm.class || !timetableForm.day) {
      toast.error('Please select class and day');
      return;
    }

    for (let i = 0; i < timetableForm.periods.length; i++) {
      const period = timetableForm.periods[i];
      if (!period.subject || !period.time || !period.teacher) {
        toast.error(`Please fill all fields for period ${i + 1}`);
        return;
      }
    }

    try {
      await axios.post(`${API_BASE}/timetable`, timetableForm);
      toast.success('Timetable added successfully!');
      setTimetableForm({ class: '', day: '', periods: [{ subject: '', time: '', teacher: '' }] });
    } catch (error) {
      toast.error('Error adding timetable: ' + (error.response?.data?.message || error.message));
    }
  };

  const addPeriod = () => {
    setTimetableForm({
      ...timetableForm,
      periods: [...timetableForm.periods, { subject: '', time: '', teacher: '' }]
    });
  };

  const updatePeriod = (index, field, value) => {
    const updatedPeriods = timetableForm.periods.map((period, i) =>
      i === index ? { ...period, [field]: value } : period
    );
    setTimetableForm({ ...timetableForm, periods: updatedPeriods });
  };

  const addExamSubject = () => {
    if (!examSubjectForm.subject || !examSubjectForm.date || !examSubjectForm.time) {
      toast.error('Please fill all required fields for the subject');
      return;
    }

    const date = new Date(examSubjectForm.date);
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const day = days[date.getDay()];

    const newSubject = {
      ...examSubjectForm,
      day: day,
      maxMarks: parseInt(examSubjectForm.maxMarks) || 100,
      passMarks: parseInt(examSubjectForm.passMarks) || 35
    };

    setExamTimetableForm(prev => ({
      ...prev,
      subjects: [...prev.subjects, newSubject]
    }));

    setExamSubjectForm({
      subject: '',
      date: '',
      time: '',
      maxMarks: 100,
      passMarks: 35
    });
  };

  const removeExamSubject = (index) => {
    setExamTimetableForm(prev => ({
      ...prev,
      subjects: prev.subjects.filter((_, i) => i !== index)
    }));
  };

  const addExamTimetable = async () => {
    if (!examTimetableForm.examName || !examTimetableForm.class || !examTimetableForm.examType) {
      toast.error('Please fill all required fields');
      return;
    }

    if (examTimetableForm.subjects.length === 0) {
      toast.error('Please add at least one subject');
      return;
    }

    const dates = examTimetableForm.subjects.map(s => s.date).sort();
    const startDate = dates[0];
    const endDate = dates[dates.length - 1];

    try {
      const response = await axios.post(`${API_BASE}/exam-timetable`, {
        ...examTimetableForm,
        startDate,
        endDate
      });
      
      toast.success('Exam timetable added successfully!');
      setExamTimetables([...examTimetables, response.data]);
      setExamTimetableForm({
        examName: '',
        class: '',
        startDate: '',
        endDate: '',
        examType: '',
        subjects: []
      });
    } catch (error) {
      toast.error('Error adding exam timetable: ' + (error.response?.data?.message || error.message));
    }
  };

  const deleteExamTimetable = async (id) => {
    if (window.confirm('Are you sure you want to delete this exam timetable?')) {
      try {
        await axios.delete(`${API_BASE}/exam-timetable/${id}`);
        setExamTimetables(examTimetables.filter(et => et._id !== id));
        toast.success('Exam timetable deleted successfully!');
      } catch (error) {
        toast.error('Error deleting exam timetable: ' + (error.response?.data?.message || error.message));
      }
    }
  };

  // Render Login Screen
  if (!isAuthenticated) {
    return (
      <div className="login-container">
        <ToastContainer position="top-right" autoClose={3000} />
        <div className="login-box">
          <div className="login-header">
            <h1>ZPHS(B) HIGH SCHOOL</h1>
            <h2>Admin Login</h2>
          </div>
          
          {serverStatus && (
            <div className={`server-status ${serverStatus.status === 'OK' ? 'success' : 'error'}`}>
              {serverStatus.status === 'OK' ? '✅ Server Connected' : '❌ Server Not Connected'}
            </div>
          )}
          
          <div className="init-section">
            <button
              onClick={initializeDatabase}
              disabled={initLoading}
              className="init-button"
            >
              {initLoading ? 'Initializing...' : '🚀 Initialize Database (First Time Only)'}
            </button>
            {initMessage && (
              <p className={`init-message ${initMessage.includes('✅') ? 'success' : 'error'}`}>
                {initMessage}
              </p>
            )}
          </div>
          
          {loginError && (
            <div className="error-message">
              {loginError}
            </div>
          )}
          
          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label>Mobile Number</label>
              <input
                type="text"
                value={loginForm.mobile}
                onChange={(e) => setLoginForm({...loginForm, mobile: e.target.value})}
                placeholder="Enter admin mobile"
                required
              />
            </div>
            
            <div className="form-group">
              <label>Password</label>
              <input
                type="password"
                value={loginForm.password}
                onChange={(e) => setLoginForm({...loginForm, password: e.target.value})}
                placeholder="Enter password"
                required
              />
            </div>
            
            <button 
              type="submit" 
              disabled={loginLoading}
              className="login-button"
            >
              {loginLoading ? 'Logging in...' : 'Login'}
            </button>
          </form>
          
          <div className="login-footer">
            <p><strong>Default Admin:</strong> 9999999999 / admin123</p>
            <p><strong>Default Incharge:</strong> 8888888888 / incharge123</p>
            <p className="copyright">Designed & Developed by V Soft</p>
          </div>
        </div>
      </div>
    );
  }

  // Render Dashboard
  const renderDashboard = () => (
    <div className="dashboard">
      <div className="dashboard-header">
        <div>
          <h2>Welcome, {user?.name}!</h2>
          <p>Admin Dashboard</p>
        </div>
        <button onClick={handleLogout} className="logout-button">
          Logout
        </button>
      </div>
      
      {loading ? (
        <div className="loading">Loading...</div>
      ) : (
        <div className="stats-grid">
          <div className="stat-card">
            <h3>Total Students</h3>
            <p className="stat-value">{students.length}</p>
          </div>
          <div className="stat-card">
            <h3>Total Users</h3>
            <p className="stat-value">{users.length}</p>
          </div>
          <div className="stat-card">
            <h3>Total Events</h3>
            <p className="stat-value">{events.length}</p>
          </div>
          <div className="stat-card">
            <h3>Exam Timetables</h3>
            <p className="stat-value">{examTimetables.length}</p>
          </div>
        </div>
      )}
    </div>
  );

  const renderUserManagement = () => (
    <div className="section">
      <h2>User Management</h2>
      
      <div className="card">
        <h3>Create New User</h3>
        <div className="form-grid">
          <input
            type="text"
            placeholder="Name *"
            value={userForm.name}
            onChange={(e) => setUserForm({...userForm, name: e.target.value})}
          />
          <input
            type="text"
            placeholder="Mobile Number *"
            value={userForm.mobile}
            onChange={(e) => setUserForm({...userForm, mobile: e.target.value})}
          />
          <input
            type="password"
            placeholder="Password *"
            value={userForm.password}
            onChange={(e) => setUserForm({...userForm, password: e.target.value})}
          />
          <select
            value={userForm.role}
            onChange={(e) => setUserForm({...userForm, role: e.target.value})}
          >
            <option value="incharge">Class Incharge</option>
            <option value="admin">Admin</option>
          </select>
          
          {userForm.role === 'incharge' && (
            <select
              value={userForm.assignedClass}
              onChange={(e) => setUserForm({...userForm, assignedClass: e.target.value})}
            >
              <option value="">Select Class *</option>
              <option value="8th">8th Grade</option>
              <option value="9th">9th Grade</option>
              <option value="10th">10th Grade</option>
            </select>
          )}
          
          <button onClick={createUser} className="primary-button">
            Create User
          </button>
        </div>
      </div>

      <div className="card">
        <h3>Existing Users ({users.length})</h3>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Mobile</th>
                <th>Role</th>
                <th>Assigned Class</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map(user => (
                <tr key={user._id}>
                  <td>{user.name}</td>
                  <td>{user.mobile}</td>
                  <td>
                    <span className={`badge ${user.role}`}>
                      {user.role}
                    </span>
                  </td>
                  <td>{user.assignedClass || '-'}</td>
                  <td>
                    <button 
                      onClick={() => deleteUser(user._id)}
                      className="delete-button"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const renderStudents = () => (
    <div className="section">
      <h2>Student Management</h2>
      
      <div className="card">
        <h3>Bulk Upload via CSV</h3>
        <div className="upload-section">
          <input
            type="file"
            accept=".csv"
            onChange={(e) => setCsvFile(e.target.files[0])}
            className="file-input"
          />
          <div className="button-group">
            <button onClick={handleCsvUpload} className="primary-button">
              Upload CSV
            </button>
            <button onClick={addManualStudent} className="secondary-button">
              Add Single Student
            </button>
          </div>
        </div>
        {uploadStatus && <div className="status-message">{uploadStatus}</div>}
        <div className="info-box">
          <h4>CSV Format:</h4>
          <p>name,admissionNumber,mobile,class,parentMobile,address</p>
          <p className="example">Example: John Doe,A001,1234567890,10th,9876543210,Hyderabad</p>
        </div>
      </div>

      <div className="card">
        <h3>All Students ({students.length})</h3>
        <div className="filter-section">
          <select onChange={(e) => setSelectedClass(e.target.value)} value={selectedClass}>
            <option value="">All Classes</option>
            <option value="8th">8th Grade</option>
            <option value="9th">9th Grade</option>
            <option value="10th">10th Grade</option>
          </select>
        </div>
        
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Admission No</th>
                <th>Mobile</th>
                <th>Class</th>
                <th>Parent Mobile</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {students
                .filter(student => !selectedClass || student.class === selectedClass)
                .map(student => (
                  <tr key={student._id}>
                    <td>{student.name}</td>
                    <td>{student.admissionNumber}</td>
                    <td>{student.mobile}</td>
                    <td>{student.class}</td>
                    <td>{student.parentMobile || '-'}</td>
                    <td>
                      <button 
                        onClick={() => deleteStudent(student._id)}
                        className="delete-button"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const renderEvents = () => (
    <div className="section">
      <h2>Events & Notifications</h2>
      
      <div className="card">
        <h3>Add New Event with Image</h3>
        <div className="form-grid">
          <input 
            type="text" 
            placeholder="Event Title *" 
            value={eventForm.title} 
            onChange={(e) => setEventForm({...eventForm, title: e.target.value})} 
          />
          <textarea 
            placeholder="Event Description" 
            value={eventForm.description} 
            onChange={(e) => setEventForm({...eventForm, description: e.target.value})} 
            rows="3"
          />
          <input 
            type="date" 
            value={eventForm.date} 
            onChange={(e) => setEventForm({...eventForm, date: e.target.value})} 
          />
          <input 
            type="time" 
            value={eventForm.time} 
            onChange={(e) => setEventForm({...eventForm, time: e.target.value})} 
          />
          
          <div className="file-upload">
            <label>Event Image (Optional)</label>
            <input
              type="file"
              accept="image/*"
              onChange={handleEventImageChange}
            />
          </div>
          
          {imagePreview && (
            <div className="image-preview">
              <img src={imagePreview} alt="Preview" />
            </div>
          )}
          
          <button onClick={addEvent} className="primary-button">
            Add Event
          </button>
        </div>
      </div>
      
      <div className="events-grid">
        {events.map(event => (
          <div key={event._id} className="event-card">
            <div className="event-header">
              <h4>{event.title}</h4>
              <div className="event-actions">
                <button 
                  onClick={() => showUploadImageDialog(event)}
                  className="icon-button"
                  title="Update Image"
                >
                  📷
                </button>
                <button 
                  onClick={() => deleteEvent(event._id)} 
                  className="delete-button"
                  title="Delete Event"
                >
                  ×
                </button>
              </div>
            </div>
            
            {event.imageUrl && (
              <div className="event-image">
                <img 
                  src={`${API_BASE.replace('/api', '')}${event.imageUrl}`}
                  alt={event.title}
                  onError={(e) => {
                    e.target.style.display = 'none';
                  }}
                />
              </div>
            )}
            
            <p className="event-description">{event.description}</p>
            <div className="event-meta">
              <span className="event-date">📅 {event.date}</span>
              <span className="event-time">⏰ {event.time}</span>
            </div>
            <small>Created: {new Date(event.createdAt).toLocaleDateString()}</small>
          </div>
        ))}
      </div>

      {showEventImageDialog && (
        <div className="modal-overlay">
          <div className="modal">
            <h3>Update Event Image</h3>
            <p><strong>{selectedEventForImage?.title}</strong></p>
            
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setSelectedEventImage(e.target.files[0])}
              className="modal-input"
            />
            
            {selectedEventImage && (
              <div className="image-preview">
                <img src={URL.createObjectURL(selectedEventImage)} alt="Preview" />
              </div>
            )}
            
            <div className="modal-actions">
              <button 
                onClick={() => {
                  setShowEventImageDialog(false);
                  setSelectedEventImage(null);
                  setSelectedEventForImage(null);
                }}
                className="secondary-button"
              >
                Cancel
              </button>
              <button 
                onClick={() => updateEventImage(selectedEventForImage._id)}
                disabled={!selectedEventImage}
                className="primary-button"
              >
                Upload Image
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const renderTimetable = () => (
    <div className="section">
      <h2>Class Timetable Management</h2>
      
      <div className="card">
        <h3>Add/Update Timetable</h3>
        <div className="form-grid">
          <select value={timetableForm.class} onChange={(e) => setTimetableForm({...timetableForm, class: e.target.value})}>
            <option value="">Select Class *</option>
            <option value="8th">8th Grade</option>
            <option value="9th">9th Grade</option>
            <option value="10th">10th Grade</option>
          </select>
          <select value={timetableForm.day} onChange={(e) => setTimetableForm({...timetableForm, day: e.target.value})}>
            <option value="">Select Day *</option>
            <option value="Monday">Monday</option>
            <option value="Tuesday">Tuesday</option>
            <option value="Wednesday">Wednesday</option>
            <option value="Thursday">Thursday</option>
            <option value="Friday">Friday</option>
            <option value="Saturday">Saturday</option>
          </select>
          
          <h4 className="full-width">Periods Schedule:</h4>
          {timetableForm.periods.map((period, index) => (
            <div key={index} className="period-row full-width">
              <input 
                type="text" 
                placeholder="Subject *" 
                value={period.subject} 
                onChange={(e) => updatePeriod(index, 'subject', e.target.value)} 
              />
              <input 
                type="text" 
                placeholder="Time *" 
                value={period.time} 
                onChange={(e) => updatePeriod(index, 'time', e.target.value)} 
              />
              <input 
                type="text" 
                placeholder="Teacher *" 
                value={period.teacher} 
                onChange={(e) => updatePeriod(index, 'teacher', e.target.value)} 
              />
            </div>
          ))}
          <div className="button-group full-width">
            <button onClick={addPeriod} className="secondary-button">
              Add Another Period
            </button>
            <button onClick={addTimetable} className="primary-button">
              Save Timetable
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const renderExamTimetable = () => (
    <div className="section">
      <h2>Exam Timetable Management</h2>
      
      <div className="card">
        <h3>Create New Exam Timetable</h3>
        <div className="form-grid">
          <input 
            type="text" 
            placeholder="Exam Name *" 
            value={examTimetableForm.examName} 
            onChange={(e) => setExamTimetableForm({...examTimetableForm, examName: e.target.value})} 
          />
          
          <select value={examTimetableForm.class} onChange={(e) => setExamTimetableForm({...examTimetableForm, class: e.target.value})}>
            <option value="">Select Class *</option>
            <option value="8th">8th Grade</option>
            <option value="9th">9th Grade</option>
            <option value="10th">10th Grade</option>
          </select>
          
          <select value={examTimetableForm.examType} onChange={(e) => setExamTimetableForm({...examTimetableForm, examType: e.target.value})}>
            <option value="">Select Exam Type *</option>
            <option value="Unit Test 1">Unit Test 1</option>
            <option value="Unit Test 2">Unit Test 2</option>
            <option value="Mid Term">Mid Term</option>
            <option value="Final Exam">Final Exam</option>
          </select>
        </div>

        <h4>Add Subjects</h4>
        <div className="subject-form">
          <div className="form-grid">
            <input 
              type="text" 
              placeholder="Subject *" 
              value={examSubjectForm.subject} 
              onChange={(e) => setExamSubjectForm({...examSubjectForm, subject: e.target.value})} 
            />
            <input 
              type="date" 
              value={examSubjectForm.date} 
              onChange={(e) => setExamSubjectForm({...examSubjectForm, date: e.target.value})} 
            />
            <input 
              type="text" 
              placeholder="Time *" 
              value={examSubjectForm.time} 
              onChange={(e) => setExamSubjectForm({...examSubjectForm, time: e.target.value})} 
            />
          </div>
          <div className="form-grid">
            <input 
              type="number" 
              placeholder="Max Marks *" 
              value={examSubjectForm.maxMarks} 
              onChange={(e) => setExamSubjectForm({...examSubjectForm, maxMarks: e.target.value})} 
            />
            <input 
              type="number" 
              placeholder="Pass Marks *" 
              value={examSubjectForm.passMarks} 
              onChange={(e) => setExamSubjectForm({...examSubjectForm, passMarks: e.target.value})} 
            />
            <button onClick={addExamSubject} className="secondary-button">
              Add
            </button>
          </div>
        </div>

        {examTimetableForm.subjects.length > 0 && (
          <div className="subjects-list">
            <h4>Added Subjects ({examTimetableForm.subjects.length})</h4>
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Subject</th>
                    <th>Date</th>
                    <th>Time</th>
                    <th>Max</th>
                    <th>Pass</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {examTimetableForm.subjects.map((subject, index) => (
                    <tr key={index}>
                      <td>{subject.subject}</td>
                      <td>{subject.date}</td>
                      <td>{subject.time}</td>
                      <td>{subject.maxMarks}</td>
                      <td>{subject.passMarks}</td>
                      <td>
                        <button onClick={() => removeExamSubject(index)} className="delete-button">
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <button 
          onClick={addExamTimetable} 
          className="primary-button full-width"
        >
          Create Exam Timetable
        </button>
      </div>

      <div className="card">
        <h3>Existing Exam Timetables</h3>
        <div className="filter-section">
          <select value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)}>
            <option value="">All Classes</option>
            <option value="8th">8th Grade</option>
            <option value="9th">9th Grade</option>
            <option value="10th">10th Grade</option>
          </select>
        </div>

        {examTimetables.length > 0 ? (
          <div className="exam-list">
            {examTimetables.map(exam => (
              <div key={exam._id} className="exam-card">
                <div className="exam-header">
                  <h4>{exam.examName}</h4>
                  <button onClick={() => deleteExamTimetable(exam._id)} className="delete-button">Delete</button>
                </div>
                <div className="exam-info">
                  <span><strong>Class:</strong> {exam.class}</span>
                  <span><strong>Exam Type:</strong> {exam.examType}</span>
                  <span><strong>Duration:</strong> {new Date(exam.startDate).toLocaleDateString()} to {new Date(exam.endDate).toLocaleDateString()}</span>
                </div>
                <div className="table-responsive">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Subject</th>
                        <th>Date</th>
                        <th>Time</th>
                        <th>Max</th>
                        <th>Pass</th>
                      </tr>
                    </thead>
                    <tbody>
                      {exam.subjects.map((subject, idx) => (
                        <tr key={idx}>
                          <td>{subject.subject}</td>
                          <td>{new Date(subject.date).toLocaleDateString()}</td>
                          <td>{subject.time}</td>
                          <td>{subject.maxMarks}</td>
                          <td>{subject.passMarks}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <small>Created: {new Date(exam.createdAt).toLocaleDateString()}</small>
              </div>
            ))}
          </div>
        ) : (
          <p>No exam timetables found.</p>
        )}
      </div>
    </div>
  );

  const renderSimpleFeeManagement = () => (
    <div className="fee-management">
      <div className="fee-header">
        <h2>Fee Management</h2>
        <div className="fee-actions">
          <button onClick={debugFeeRecords} className="debug-button">
            Debug
          </button>
          <button onClick={refreshFeeData} className="refresh-button">
            <span>🔄</span> Refresh Data
          </button>
        </div>
      </div>
      
      <div className="class-selector">
        <label>Select Class:</label>
        <select
          value={selectedSimpleFeeClass}
          onChange={(e) => {
            const newClass = e.target.value;
            setSelectedSimpleFeeClass(newClass);
            localStorage.setItem('selectedFeeClass', newClass);
          }}
        >
          <option value="">-- Select Class --</option>
          <option value="8th">8th Grade</option>
          <option value="9th">9th Grade</option>
          <option value="10th">10th Grade</option>
        </select>
        
        {selectedSimpleFeeClass && !feeLoading && (
          <span className="record-count">
            {simpleFeeStudents.filter(s => s.totalAmount > 0).length} students have fee records
          </span>
        )}
      </div>
      
      {selectedSimpleFeeClass && (
        <div className="fee-table-container">
          <h3>Student Fee Details - {selectedSimpleFeeClass}</h3>
          
          {feeLoading ? (
            <div className="loading">Loading fee data...</div>
          ) : simpleFeeStudents.length === 0 ? (
            <div className="no-data">
              <p>No students found in this class.</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Admission No</th>
                    <th className="text-right">Total (₹)</th>
                    <th className="text-right">Paid (₹)</th>
                    <th className="text-right">Balance (₹)</th>
                    <th className="text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {simpleFeeStudents.map((student, index) => {
                    const hasRecord = student.totalAmount > 0;
                    
                    return (
                      <tr key={student.studentId} className={index % 2 === 0 ? 'even' : 'odd'}>
                        <td>
                          <div className="student-name">{student.name}</div>
                          <div className="student-mobile">{student.mobile}</div>
                        </td>
                        <td>{student.admissionNumber}</td>
                        <td className="text-right total-fee">₹{student.totalAmount?.toLocaleString() || '0'}</td>
                        <td className="text-right paid-fee">₹{student.paidAmount?.toLocaleString() || '0'}</td>
                        <td className={`text-right balance-fee ${student.balanceAmount > 0 ? 'due' : 'paid'}`}>
                          ₹{student.balanceAmount?.toLocaleString() || '0'}
                        </td>
                        <td className="action-buttons">
                          <button
                            onClick={() => {
                              const studentWithClass = {
                                ...student,
                                className: student.className || student.class || selectedSimpleFeeClass
                              };
                              setSelectedSimpleFeeStudent(studentWithClass);
                              setTotalAmountInput(student.totalAmount);
                              setShowTotalModal(true);
                            }}
                            className="update-button"
                          >
                            {hasRecord ? 'Update' : 'Set Total'}
                          </button>
                          <button
                            onClick={() => {
                              const studentWithClass = {
                                ...student,
                                className: student.className || student.class || selectedSimpleFeeClass
                              };
                              setSelectedSimpleFeeStudent(studentWithClass);
                              setShowPaymentModal(true);
                            }}
                            className={`payment-button ${hasRecord ? 'active' : 'disabled'}`}
                            disabled={!hasRecord}
                          >
                            Pay
                          </button>
                          <button
                            onClick={() => {
                              setSelectedSimpleFeeStudent(student);
                              viewSimplePaymentHistory(student.studentId);
                            }}
                            className="history-button"
                          >
                            History
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      
      {/* Set/Update Total Modal */}
      {showTotalModal && (
        <div className="modal-overlay">
          <div className="modal">
            <h3>{selectedSimpleFeeStudent?.totalAmount > 0 ? 'Update Total Fee' : 'Set Total Fee'} - {selectedSimpleFeeStudent?.name}</h3>
          
            {selectedSimpleFeeStudent?.totalAmount > 0 && (
              <div className="summary-box">
                <div className="summary-row">
                  <span>Current Total:</span>
                  <span className="summary-value">₹{selectedSimpleFeeStudent?.totalAmount}</span>
                </div>
                <div className="summary-row">
                  <span>Paid Amount:</span>
                  <span className="summary-value paid">₹{selectedSimpleFeeStudent?.paidAmount}</span>
                </div>
                <div className="summary-row">
                  <span>Current Balance:</span>
                  <span className={`summary-value ${selectedSimpleFeeStudent?.balanceAmount > 0 ? 'due' : 'paid'}`}>
                    ₹{selectedSimpleFeeStudent?.balanceAmount}
                  </span>
                </div>
              </div>
            )}
          
            <div className="form-group">
              <label>New Total Amount (₹)</label>
              <input
                type="number"
                value={totalAmountInput}
                onChange={(e) => setTotalAmountInput(e.target.value)}
                placeholder="Enter total fee amount"
                autoFocus
                min="1"
              />
            </div>
          
            {selectedSimpleFeeStudent?.totalAmount > 0 && (
              <div className="warning-message">
                <strong>Note:</strong> After update, new balance will be: ₹{(parseFloat(totalAmountInput || 0) - selectedSimpleFeeStudent?.paidAmount).toFixed(2)}
              </div>
            )}
          
            <div className="modal-actions">
              <button onClick={() => {
                setShowTotalModal(false);
                setTotalAmountInput('');
              }} className="secondary-button">
                Cancel
              </button>
              <button onClick={updateStudentTotalFee} className="primary-button">
                {selectedSimpleFeeStudent?.totalAmount > 0 ? 'Update' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Payment Modal */}
      {showPaymentModal && (
        <div className="modal-overlay">
          <div className="modal">
            <h3>Record Payment - {selectedSimpleFeeStudent?.name}</h3>
          
            <div className="summary-box horizontal">
              <div>
                <span className="label">Total</span>
                <span className="value">₹{selectedSimpleFeeStudent?.totalAmount}</span>
              </div>
              <div>
                <span className="label">Paid</span>
                <span className="value paid">₹{selectedSimpleFeeStudent?.paidAmount}</span>
              </div>
              <div>
                <span className="label">Balance</span>
                <span className={`value ${selectedSimpleFeeStudent?.balanceAmount > 0 ? 'due' : 'paid'}`}>
                  ₹{selectedSimpleFeeStudent?.balanceAmount}
                </span>
              </div>
            </div>
          
            <div className="form-group">
              <label>Amount (₹)</label>
              <input
                type="number"
                value={paymentInput.amount}
                onChange={(e) => setPaymentInput({...paymentInput, amount: e.target.value})}
                placeholder="Enter payment amount"
                max={selectedSimpleFeeStudent?.balanceAmount}
                min="1"
                autoFocus
              />
              <div className="field-hint">Max amount: ₹{selectedSimpleFeeStudent?.balanceAmount}</div>
            </div>
          
            <div className="form-group">
              <label>Payment Mode</label>
              <select
                value={paymentInput.mode}
                onChange={(e) => setPaymentInput({...paymentInput, mode: e.target.value})}
              >
                <option value="Cash">Cash</option>
                <option value="Cheque">Cheque</option>
                <option value="Online Transfer">Online Transfer</option>
                <option value="DD">Demand Draft</option>
              </select>
            </div>
          
            <div className="form-group">
              <label>Remarks (Optional)</label>
              <textarea
                value={paymentInput.remarks}
                onChange={(e) => setPaymentInput({...paymentInput, remarks: e.target.value})}
                rows="2"
                placeholder="e.g., Term 1 fee, Installment, etc."
              />
            </div>
          
            <div className="modal-actions">
              <button onClick={() => {
                setShowPaymentModal(false);
                setPaymentInput({ amount: '', mode: 'Cash', remarks: '' });
              }} className="secondary-button">
                Cancel
              </button>
              <button onClick={recordSimplePayment} className="primary-button">
                Record Payment
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* History Modal */}
      {showHistoryModal && (
        <div className="modal-overlay">
          <div className="modal wide-modal">
            <h3>Payment History - {selectedSimpleFeeStudent?.name}</h3>
          
            {simplePaymentHistory.length === 0 ? (
              <div className="no-data">No payment history found</div>
            ) : (
              <div className="history-list">
                {simplePaymentHistory.map((payment, index) => (
                  <div key={index} className="history-item">
                    <div className="history-header">
                      <span className="history-amount">₹{payment.amount}</span>
                      <span className="history-date">
                        {new Date(payment.paymentDate).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="history-body">
                      <span className="history-mode">{payment.paymentMode}</span>
                      {payment.remarks && (
                        <div className="history-remarks">"{payment.remarks}"</div>
                      )}
                    </div>
                    <div className="history-footer">
                      Recorded by: {payment.recordedBy?.name || 'Admin'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          
            <div className="modal-actions">
              <button onClick={() => setShowHistoryModal(false)} className="primary-button">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const renderReportHistory = () => (
    <div className="section">
      <h2>Report History</h2>
      
      <div className="card">
        <h3>Filters</h3>
        <div className="filters-grid">
          <select
            value={historyFilters.module}
            onChange={(e) => setHistoryFilters({...historyFilters, module: e.target.value})}
          >
            <option value="">All Modules</option>
            <option value="STUDENT">Student</option>
            <option value="ATTENDANCE">Attendance</option>
            <option value="HOMEWORK">Homework</option>
            <option value="QUIZ">Quiz</option>
            <option value="PROGRESS_REPORT">Progress Report</option>
            <option value="EVENT">Event</option>
            <option value="TIMETABLE">Timetable</option>
            <option value="EXAM_TIMETABLE">Exam Timetable</option>
          </select>
          
          <select
            value={historyFilters.action}
            onChange={(e) => setHistoryFilters({...historyFilters, action: e.target.value})}
          >
            <option value="">All Actions</option>
            <option value="CREATE">Create</option>
            <option value="UPDATE">Update</option>
            <option value="DELETE">Delete</option>
            <option value="MARK">Mark</option>
            <option value="BULK_UPLOAD">Bulk Upload</option>
          </select>
          
          <input
            type="date"
            value={historyFilters.startDate}
            onChange={(e) => setHistoryFilters({...historyFilters, startDate: e.target.value})}
          />
          
          <input
            type="date"
            value={historyFilters.endDate}
            onChange={(e) => setHistoryFilters({...historyFilters, endDate: e.target.value})}
          />
          
          <button onClick={loadReportHistory} className="primary-button">
            Apply Filters
          </button>
        </div>
      </div>

      <div className="card">
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date & Time</th>
                <th>User</th>
                <th>Action</th>
                <th>Module</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {reportHistory.map(record => (
                <tr key={record._id}>
                  <td>{new Date(record.performedAt).toLocaleString()}</td>
                  <td>{record.performedBy?.name || 'System'} ({record.performedBy?.role || 'N/A'})</td>
                  <td>
                    <span className={`badge action-${record.action?.toLowerCase()}`}>
                      {record.action}
                    </span>
                  </td>
                  <td>{record.module}</td>
                  <td>
                    <pre className="details-pre">
                      {JSON.stringify(record.details, null, 2)}
                    </pre>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  return (
    <div className="app">
      <ToastContainer position="top-right" autoClose={3000} />
      
      <header className="app-header">
        <div className="header-content">
          <h1>ZPHS(B) HIGH SCHOOL - ADMIN PANEL</h1>
          <div className="user-info">
            <span>{user?.name}</span>
            <button onClick={handleLogout} className="logout-button">
              Logout
            </button>
          </div>
        </div>
        <nav className="app-nav">
          <button onClick={() => setActiveTab('dashboard')} className={activeTab === 'dashboard' ? 'active' : ''}>
            Dashboard
          </button>
          <button onClick={() => setActiveTab('users')} className={activeTab === 'users' ? 'active' : ''}>
            Users
          </button>
          <button onClick={() => setActiveTab('students')} className={activeTab === 'students' ? 'active' : ''}>
            Students
          </button>
          <button onClick={() => setActiveTab('events')} className={activeTab === 'events' ? 'active' : ''}>
            Events
          </button>
          <button onClick={() => setActiveTab('timetable')} className={activeTab === 'timetable' ? 'active' : ''}>
            Class Timetable
          </button>
          <button onClick={() => setActiveTab('exam-timetable')} className={activeTab === 'exam-timetable' ? 'active' : ''}>
            Exam Timetable
          </button>
          <button onClick={() => setActiveTab('history')} className={activeTab === 'history' ? 'active' : ''}>
            Report History
          </button>
          <button onClick={() => setActiveTab('simple-fee')} className={activeTab === 'simple-fee' ? 'active' : ''}>
            Fee Management
          </button>
        </nav>
      </header>

      <main className="app-main">
        {activeTab === 'dashboard' && renderDashboard()}
        {activeTab === 'users' && renderUserManagement()}
        {activeTab === 'students' && renderStudents()}
        {activeTab === 'events' && renderEvents()}
        {activeTab === 'timetable' && renderTimetable()}
        {activeTab === 'exam-timetable' && renderExamTimetable()}
        {activeTab === 'simple-fee' && renderSimpleFeeManagement()}
        {activeTab === 'history' && renderReportHistory()}
      </main>

      <footer className="app-footer">
        <p>&copy; 2026 ZPHS (B) HIGH SCHOOL. All rights reserved.</p>
        <p className="developer">Designed and Developed by V Soft</p>
      </footer>
    </div>
  );
};

export default AdminPanel;