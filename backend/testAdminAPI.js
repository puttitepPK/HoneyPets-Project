const API_URL = 'http://localhost:3000';

async function testAdminAPI() {
  try {
    console.log('🧪 Testing Admin API...\n');

    // Step 1: Login as admin
    console.log('📝 Step 1: Logging in as admin...');
    let loginRes = await fetch(`${API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        usernameOrPhone: 'admin',
        password: 'admin123'
      })
    });

    let loginData = await loginRes.json();
    console.log('Login response:', JSON.stringify(loginData, null, 2));
    
    if (!loginRes.ok) {
      console.error('❌ Login failed');
      return;
    }

    const token = loginData.data?.token || loginData.token;
    
    if (!token) {
      console.error('❌ No token in response');
      return;
    }

    console.log('✅ Login successful!');
    console.log(`Token: ${token.substring(0, 20)}...`);

    // Step 2: Test getting users by role
    console.log('\n📋 Step 2: Getting users by role...');
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };

    // Test getting users (customers)
    console.log('\n🔍 Getting USERS (role=user)...');
    let usersRes = await fetch(`${API_URL}/api/admin/users?role=user`, { headers });
    let usersData = await usersRes.json();
    
    console.log('Response status:', usersRes.status);
    console.log('Response body:', JSON.stringify(usersData, null, 2));

  } catch (error) {
    console.error('\n❌ Error:', error.message);
  }
}

testAdminAPI();