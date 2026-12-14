import React from 'react'
import Hero from '../components/Hero'
import CoursesSection from './CoursesSection'
import CourseCard from '../components/CourseCard'
import InstructorCTA from '../components/InstructorCTA'
import WhySection from '../components/WhySection'
import Testimonials from '../components/Testimonials'
import TrustedBy from '../components/TrustedBy'

function Home() {
  return (
    <div>
      <Hero />
      <CoursesSection />
      <CourseCard />
      <WhySection />
      <InstructorCTA />
     <Testimonials />
      <TrustedBy />
          
        
    </div>
  )
}

export default Home
