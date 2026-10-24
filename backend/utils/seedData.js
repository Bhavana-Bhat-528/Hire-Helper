import User from '../models/User.js';
import Task from '../models/Task.js';
import Request from '../models/Request.js';
import Notification from '../models/Notification.js';

export const seedDatabaseIfEmpty = async () => {
  try {
    const userCount = await User.countDocuments();
    if (userCount > 0) {
      console.log(`Database already has ${userCount} users. Skipping initial seed.`);
      return;
    }

    console.log('Database empty. Seeding initial test data for Hire-Helper...');

    // Requester User
    const requester = await User.create({
      name: 'Sarah Jenkins',
      email: 'sarah.jenkins@example.com',
      phone: '+14155552671',
      avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150',
      passwordHash: 'dummy_hash_for_dev_session',
      role: 'business',
      isVerified: true,
    });

    // Service Providers (jobseeker role)
    const provider1 = await User.create({
      name: 'David Chen',
      email: 'david.plumbing@example.com',
      phone: '+14155550144',
      avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150',
      passwordHash: 'dummy_hash_for_dev_session',
      role: 'jobseeker',
      isVerified: true,
    });

    const provider2 = await User.create({
      name: 'Elena Rostova',
      email: 'elena.cleaning@example.com',
      phone: '+14155550183',
      avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
      passwordHash: 'dummy_hash_for_dev_session',
      role: 'jobseeker',
      isVerified: true,
    });

    const provider3 = await User.create({
      name: 'Marcus Miller',
      email: 'marcus.electric@example.com',
      phone: '+14155550192',
      avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150',
      passwordHash: 'dummy_hash_for_dev_session',
      role: 'jobseeker',
      isVerified: true,
    });

    const provider4 = await User.create({
      name: 'Priya Sharma',
      email: 'priya.tutor@example.com',
      phone: '+14155550155',
      avatarUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150',
      passwordHash: 'dummy_hash_for_dev_session',
      role: 'jobseeker',
      isVerified: true,
    });

    // Sample Task 1: Open with pending provider applications
    const deadline1 = new Date();
    deadline1.setDate(deadline1.getDate() + 5);

    const task1 = await Task.create({
      title: 'Kitchen Sink Drain Pipe Leak Repair',
      description: 'Under-sink pipe has developed a persistent drip. Requires inspection and PVC connector replacement. Shut-off valve already accessible.',
      category: 'Plumbing',
      budget: 120,
      deadline: deadline1,
      location: 'Downtown, 4th Ave Apt 5B',
      status: 'Open',
      postedBy: requester._id,
      assignedTo: null,
    });

    // Provider 1 applied with an offer
    await Request.create({
      task: task1._id,
      applicant: provider1._id,
      coverMessage: 'Hi Sarah! Licensed plumber with 8+ years experience. I carry standard PVC pipe couplings in my van and can arrive tomorrow morning.',
      proposedPrice: 110,
      status: 'pending',
    });

    // Provider 3 applied with an offer
    await Request.create({
      task: task1._id,
      applicant: provider3._id,
      coverMessage: 'Hello, I also do home maintenance & piping installations. Available this weekend.',
      proposedPrice: 120,
      status: 'pending',
    });

    // Sample Task 2: In Progress with assigned provider
    const deadline2 = new Date();
    deadline2.setDate(deadline2.getDate() + 10);

    const task2 = await Task.create({
      title: 'Comprehensive 2-Bedroom Apartment Deep Clean',
      description: 'Move-in deep cleaning including baseboards, windows interior, kitchen appliances, and hardwood floor polish.',
      category: 'Cleaning',
      budget: 180,
      deadline: deadline2,
      location: 'Capitol Hill, Seattle',
      status: 'In Progress',
      postedBy: requester._id,
      assignedTo: provider2._id,
    });

    await Request.create({
      task: task2._id,
      applicant: provider2._id,
      coverMessage: 'Professional eco-friendly cleaning supplies provided. Insured and 5-star rated.',
      proposedPrice: 180,
      status: 'accepted',
      respondedAt: new Date(),
    });

    // Notifications for Sarah
    await Notification.create({
      user: requester._id,
      relatedTask: task1._id,
      type: 'REQUEST_RECEIVED',
      message: 'David Chen submitted an offer of $110 for "Kitchen Sink Drain Pipe Leak Repair".',
    });

    await Notification.create({
      user: requester._id,
      relatedTask: task2._id,
      type: 'REQUEST_ACCEPTED',
      message: 'Elena Rostova was confirmed as provider for "Comprehensive 2-Bedroom Apartment Deep Clean".',
    });

    console.log('Database seeded successfully with initial users, tasks, and provider offers!');
  } catch (error) {
    console.error('Error seeding initial data:', error);
  }
};
