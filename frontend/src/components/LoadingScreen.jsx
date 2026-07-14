import React from 'react';

function LoadingScreen() {
  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #ffd1dc 0%, #ffe4b5 50%, #f5f5dc 100%)'
    }}>
      <div style={{ textAlign: 'center' }}>
        {/* Loading Text */}
        <h2 style={{
          fontSize: '2rem',
          fontWeight: 'bold',
          color: '#4b5563',
          marginBottom: '1rem',
          animation: 'pulse 2s ease-in-out infinite'
        }}>
          Loading...
        </h2>
        
        {/* Loading Dots */}
        <div style={{
          display: 'flex',
          justifyContent: 'center',
          gap: '0.5rem',
          marginBottom: '2rem'
        }}>
          <div style={{
            width: '12px',
            height: '12px',
            backgroundColor: '#9333ea',
            borderRadius: '50%',
            animation: 'bounce 1s ease-in-out infinite'
          }}></div>
          <div style={{
            width: '12px',
            height: '12px',
            backgroundColor: '#9333ea',
            borderRadius: '50%',
            animation: 'bounce 1s ease-in-out infinite',
            animationDelay: '0.15s'
          }}></div>
          <div style={{
            width: '12px',
            height: '12px',
            backgroundColor: '#9333ea',
            borderRadius: '50%',
            animation: 'bounce 1s ease-in-out infinite',
            animationDelay: '0.3s'
          }}></div>
        </div>

        {/* Progress Bar */}
        <div style={{
          width: '256px',
          height: '8px',
          backgroundColor: '#e5e7eb',
          borderRadius: '9999px',
          overflow: 'hidden',
          margin: '0 auto'
        }}>
          <div style={{
            height: '100%',
            background: 'linear-gradient(to right, #9333ea, #ec4899)',
            borderRadius: '9999px',
            animation: 'progress 2s ease-in-out infinite'
          }}></div>
        </div>

        <p style={{
          color: '#6b7280',
          fontSize: '0.875rem',
          marginTop: '1.5rem'
        }}>
          Please wait while we prepare everything...
        </p>
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
        
        @keyframes bounce {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-10px); }
        }
        
        @keyframes progress {
          0% { width: 0%; }
          50% { width: 70%; }
          100% { width: 100%; }
        }
      `}</style>
    </div>
  );
}

export default LoadingScreen;