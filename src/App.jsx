import React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  onAuthStateChanged, 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signOut,
  updateProfile,
  signInAnonymously
} from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  onSnapshot, 
  doc, 
  deleteDoc, 
  query, 
  serverTimestamp 
} from 'firebase/firestore';

// Your Firebase configuration for local development
const firebaseConfig = {
  apiKey: "AIzaSyBiMZoyQMnXRGql1ZpTe0hiIufVrR3WXlc",
  authDomain: "recipe-finder-2bb09.firebaseapp.com",
  projectId: "recipe-finder-2bb09",
  storageBucket: "recipe-finder-2bb09.firebasestorage.app",
  messagingSenderId: "762327844633",
  appId: "1:762327844633:web:64a7912a4ac27ec212a788",
  measurementId: "G-HSD0LG6XZZ"
};

const appId = "1:762327844633:web:64a7912a4ac27ec212a788";
const initialAuthToken = null;

// Helper function to show a custom alert box
const showAlert = (message, type = 'success') => {
  const alertBox = document.createElement('div');
  const baseClasses = 'fixed bottom-4 right-4 p-4 rounded-lg shadow-lg z-50 animate-slide-in-up';
  const colorClasses = type === 'error' ? 'bg-red-600 text-white' : 'bg-green-600 text-white';
  alertBox.className = `${baseClasses} ${colorClasses}`;
  alertBox.textContent = message;
  document.body.appendChild(alertBox);
  setTimeout(() => {
    alertBox.classList.add('animate-slide-out-down');
    setTimeout(() => alertBox.remove(), 500);
  }, 3000);
};

// Main App Component
const App = () => {
  const [recipes, setRecipes] = useState([]);
  const [newRecipeName, setNewRecipeName] = useState('');
  const [newIngredients, setNewIngredients] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [db, setDb] = useState(null);
  const [auth, setAuth] = useState(null);
  const [user, setUser] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Initialize Firebase and set up auth listener
  useEffect(() => {
    try {
      const app = initializeApp(firebaseConfig);
      const firestore = getFirestore(app);
      const firebaseAuth = getAuth(app);
      setDb(firestore);
      setAuth(firebaseAuth);

      const unsubscribe = onAuthStateChanged(firebaseAuth, async (currentUser) => {
        if (currentUser) {
          setUser(currentUser);
        } else {
          try {
            if (initialAuthToken) {
              await signInWithCustomToken(firebaseAuth, initialAuthToken);
            } else {
              await signInAnonymously(firebaseAuth);
            }
          } catch (error) {
            console.error("Authentication error:", error);
          }
        }
        setIsLoading(false);
      });

      return () => unsubscribe();
    } catch (error) {
      console.error("Firebase initialization error:", error);
      setIsLoading(false);
    }
  }, []);

  // Fetch recipes with real-time updates
  useEffect(() => {
    if (db && user) {
      const recipesRef = collection(db, `artifacts/${appId}/users/${user.uid}/recipes`);
      const unsubscribe = onSnapshot(recipesRef, (snapshot) => {
        const recipesData = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
        }));
        setRecipes(recipesData);
      }, (error) => {
        console.error("Failed to fetch recipes:", error);
        showAlert("Failed to load recipes.", 'error');
      });

      return () => unsubscribe();
    }
  }, [db, user]);

  const handleSignUp = async () => {
    try {
      if (!email || !password || !username) {
        showAlert("Please fill in all fields.", 'error');
        return;
      }
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(userCredential.user, { displayName: username });
      showAlert(`Welcome, ${username}! Your account has been created.`);
      setEmail('');
      setPassword('');
      setUsername('');
    } catch (error) {
      console.error("Error signing up:", error);
      showAlert(`Sign up failed: ${error.message}`, 'error');
    }
  };

  const handleSignIn = async () => {
    try {
      if (!email || !password) {
        showAlert("Please enter your email and password.", 'error');
        return;
      }
      await signInWithEmailAndPassword(auth, email, password);
      showAlert("Signed in successfully!");
      setEmail('');
      setPassword('');
    } catch (error) {
      console.error("Error signing in:", error);
      showAlert(`Sign in failed: ${error.message}`, 'error');
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      showAlert("Signed out successfully.");
    } catch (error) {
      console.error("Error signing out:", error);
      showAlert(`Sign out failed: ${error.message}`, 'error');
    }
  };

  const handleAddRecipe = async () => {
    if (!newRecipeName.trim() || !newIngredients.trim()) {
      showAlert("Please enter a recipe name and at least one ingredient.", 'error');
      return;
    }
    if (!db || !user) {
      showAlert("You must be signed in to add recipes.", 'error');
      return;
    }
    
    try {
      const ingredientsArray = newIngredients.split(',').map(s => s.trim()).filter(s => s.length > 0);
      const newRecipe = {
        name: newRecipeName.trim(),
        ingredients: ingredientsArray,
        createdAt: serverTimestamp(),
        userId: user.uid
      };
      
      await addDoc(collection(db, `artifacts/${appId}/users/${user.uid}/recipes`), newRecipe);
      showAlert(`Recipe "${newRecipeName}" added successfully!`);
      setNewRecipeName('');
      setNewIngredients('');
    } catch (error) {
      console.error("Error adding recipe: ", error);
      showAlert("Failed to add recipe. Please try again.", 'error');
    }
  };

  const handleDeleteRecipe = async (id) => {
    if (!db || !user) return;
    try {
      await deleteDoc(doc(db, `artifacts/${appId}/users/${user.uid}/recipes`, id));
      showAlert("Recipe deleted successfully!");
    } catch (error) {
      console.error("Error deleting recipe: ", error);
      showAlert("Failed to delete recipe. Please try again.", 'error');
    }
  };

  const filteredRecipes = recipes.filter(recipe => {
    const query = searchQuery.toLowerCase();
    const nameMatches = recipe.name.toLowerCase().includes(query);
    const ingredientsMatch = recipe.ingredients.some(ingredient => ingredient.toLowerCase().includes(query));
    return nameMatches || ingredientsMatch;
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-100 dark:bg-gray-900 text-gray-800 dark:text-gray-200">
        <div className="text-xl font-semibold">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900 text-gray-800 dark:text-gray-200 p-4 font-sans">
      <style>{`
        .animate-slide-in-up {
          animation: slideInUp 0.5s ease-out forwards;
        }
        .animate-slide-out-down {
          animation: slideOutDown 0.5s ease-in forwards;
        }
        @keyframes slideInUp {
          from {
            transform: translateY(100%);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }
        @keyframes slideOutDown {
          from {
            transform: translateY(0);
            opacity: 1;
          }
          to {
            transform: translateY(100%);
            opacity: 0;
          }
        }
      `}</style>

      <div className="max-w-4xl mx-auto py-8">
        <h1 className="text-5xl font-extrabold text-center mb-4 text-emerald-600 dark:text-emerald-400">Recipe Finder</h1>
        <p className="text-center text-lg mb-8">Your personal recipe book powered by Firebase.</p>

        {user ? (
          <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-xl mb-8 flex flex-col md:flex-row justify-between items-center">
            <div className="text-center md:text-left mb-4 md:mb-0">
              <p className="text-lg font-bold">Hello, {user.displayName || user.email}!</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">User ID: <span className="font-mono text-xs">{user.uid}</span></p>
            </div>
            <button
              onClick={handleSignOut}
              className="bg-red-500 text-white px-4 py-2 rounded-lg font-bold hover:bg-red-600 transition-all duration-300 shadow-md transform hover:scale-105 w-full md:w-auto"
            >
              Sign Out
            </button>
          </div>
        ) : (
          <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-xl mb-8">
            <h2 className="text-2xl font-bold mb-4 text-emerald-600 dark:text-emerald-400">Sign Up / Sign In</h2>
            <div className="flex flex-col gap-4 mb-4">
              <input
                type="text"
                className="flex-1 p-3 rounded-lg border border-gray-300 dark:border-gray-600 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-gray-50 dark:bg-gray-700 dark:text-gray-200 transition-all duration-300"
                placeholder="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
              <input
                type="email"
                className="flex-1 p-3 rounded-lg border border-gray-300 dark:border-gray-600 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-gray-50 dark:bg-gray-700 dark:text-gray-200 transition-all duration-300"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <input
                type="password"
                className="flex-1 p-3 rounded-lg border border-gray-300 dark:border-gray-600 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-gray-50 dark:bg-gray-700 dark:text-gray-200 transition-all duration-300"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div className="flex flex-col md:flex-row gap-4">
              <button
                onClick={handleSignIn}
                className="flex-1 bg-emerald-500 text-white py-3 rounded-lg font-bold hover:bg-emerald-600 transition-all duration-300 shadow-md transform hover:scale-105"
              >
                Sign In
              </button>
              <button
                onClick={handleSignUp}
                className="flex-1 bg-blue-500 text-white py-3 rounded-lg font-bold hover:bg-blue-600 transition-all duration-300 shadow-md transform hover:scale-105"
              >
                Sign Up
              </button>
            </div>
          </div>
        )}

        {user && (
          <>
            <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-xl mb-8">
              <h2 className="text-2xl font-bold mb-4 text-emerald-600 dark:text-emerald-400">Add a New Recipe</h2>
              <div className="flex flex-col md:flex-row gap-4 mb-4">
                <input
                  type="text"
                  className="flex-1 p-3 rounded-lg border border-gray-300 dark:border-gray-600 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-gray-50 dark:bg-gray-700 dark:text-gray-200 transition-all duration-300"
                  placeholder="Recipe Name (e.g., Spicy Chicken Curry)"
                  value={newRecipeName}
                  onChange={(e) => setNewRecipeName(e.target.value)}
                />
                <input
                  type="text"
                  className="flex-1 p-3 rounded-lg border border-gray-300 dark:border-gray-600 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-gray-50 dark:bg-gray-700 dark:text-gray-200 transition-all duration-300"
                  placeholder="Ingredients (e.g., chicken, onion, curry powder)"
                  value={newIngredients}
                  onChange={(e) => setNewIngredients(e.target.value)}
                />
              </div>
              <button
                onClick={handleAddRecipe}
                className="w-full bg-emerald-500 text-white py-3 rounded-lg font-bold hover:bg-emerald-600 transition-all duration-300 shadow-md transform hover:scale-105"
              >
                Add Recipe
              </button>
            </div>

            <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-xl">
              <h2 className="text-2xl font-bold mb-4 text-emerald-600 dark:text-emerald-400">Your Recipes</h2>
              <input
                type="text"
                className="w-full p-3 mb-4 rounded-lg border border-gray-300 dark:border-gray-600 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-gray-50 dark:bg-gray-700 dark:text-gray-200 transition-all duration-300"
                placeholder="Search recipes by name or ingredients..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />

              {filteredRecipes.length === 0 && (
                <p className="text-center text-gray-500 dark:text-gray-400">No recipes found. Add one above!</p>
              )}

              <ul className="space-y-4">
                {filteredRecipes.map(recipe => (
                  <li key={recipe.id} className="bg-gray-50 dark:bg-gray-700 p-4 rounded-xl shadow-inner flex flex-col md:flex-row justify-between items-start md:items-center">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{recipe.name}</h3>
                      <p className="text-sm text-gray-600 dark:text-gray-300">
                        <span className="font-medium">Ingredients:</span> {recipe.ingredients.join(', ')}
                      </p>
                    </div>
                    <button
                      onClick={() => handleDeleteRecipe(recipe.id)}
                      className="mt-3 md:mt-0 md:ml-4 bg-red-500 text-white px-4 py-2 rounded-lg font-bold hover:bg-red-600 transition-all duration-300 shadow-md transform hover:scale-105"
                    >
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default App;
