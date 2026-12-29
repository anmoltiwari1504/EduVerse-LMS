import React from 'react'
import Hero from '../components/Hero'
import CoursesSection from './CoursesSection'
import InstructorCTA from '../components/InstructorCTA'
import WhySection from '../components/WhySection'
import Testimonials from '../components/Testimonials'
import TrustedBy from '../components/TrustedBy'
import Cube3DShowcase from '../components/Cube3DShowcase'
import Steps3D from '../components/Steps3D'

function Home() {
  return (
    <div>
      <Hero />
      <Cube3DShowcase />
      <CoursesSection />
      <Steps3D />
      <WhySection />
      <InstructorCTA />
     <Testimonials />
      <TrustedBy />
          
        
    </div>
  )
}

export default Home
