This is a new [**React Native**](https://reactnative.dev) project, bootstrapped using [`@react-native-community/cli`](https://github.com/react-native-community/cli).

# Getting Started

> **Note**: Make sure you have completed the [Set Up Your Environment](https://reactnative.dev/docs/set-up-your-environment) guide before proceeding.

## Step 1: Start Metro

First, you will need to run **Metro**, the JavaScript build tool for React Native.

To start the Metro dev server, run the following command from the root of your React Native project:

```sh
# Using npm
npm start

# OR using Yarn
yarn start
```

## Step 2: Build and run your app

With Metro running, open a new terminal window/pane from the root of your React Native project, and use one of the following commands to build and run your Android or iOS app:

### Android

```sh
# Using npm
npm run android

# OR using Yarn
yarn android
```

### iOS

For iOS, remember to install CocoaPods dependencies (this only needs to be run on first clone or after updating native deps).

The first time you create a new project, run the Ruby bundler to install CocoaPods itself:

```sh
bundle install
```

Then, and every time you update your native dependencies, run:

```sh
bundle exec pod install
```

For more information, please visit [CocoaPods Getting Started guide](https://guides.cocoapods.org/using/getting-started.html).

```sh
# Using npm
npm run ios

# OR using Yarn
yarn ios
```

If everything is set up correctly, you should see your new app running in the Android Emulator, iOS Simulator, or your connected device.

This is one way to run your app — you can also build it directly from Android Studio or Xcode.

# Gerar APK

 - npx react-native bundle --platform android --dev false --entry-file index.js --bundle-output android/app/src/main/assets/index.android.bundle --assets-dest android/app/src/main/res
 - cd android
 - ./gradlew assembleRelease

# Realizar limpeza profunda
## 1- fechar processos antigos
taskkill /F /IM node.exe 2>$null
taskkill /F /IM java.exe 2>$null

## 2- limpar cache do npm
npm cache clean --force

## 3- apagar dependências e builds antigos
if (Test-Path node_modules) { Remove-Item node_modules -Recurse -Force }
if (Test-Path package-lock.json) { Remove-Item package-lock.json -Force }
if (Test-Path android\.gradle) { Remove-Item android\.gradle -Recurse -Force }
if (Test-Path android\build) { Remove-Item android\build -Recurse -Force }
if (Test-Path android\app\build) { Remove-Item android\app\build -Recurse -Force }

## 4- reinstalar dependências
npm install

## 5- limpar projeto android
cd android
.\gradlew clean
cd ..

## 6- iniciar metro limpando cache
npx react-native start --reset-cache
 
# Versão 2025.00.01
 - Alterado posição do botão de adicionar Livros;
 - Alterado largura modal;
 - Adicionado versionamento;
 - Corrigido erro ao entrar no primeiro cadastro;
 - Removido o botão Todos quando não há livro na biblioteca;

 # Versão 2025.00.02
 - Ajuste lupa tela de amigos;
 - Ajuste scroll último amigo;  
 - 

 # Versão 2026.04.01.6 - 03/01/2026
 - Adição de indicações de livros;
 - Adição de lidos e não lidos;
 
  # Versão 2026.11.01.9 - 11/01/2026
 - Adição de livros em PDF;
 - Corrigido devolução de Livros;
 - Corrigido responsividades.

  # Versão 2026.14.01.10 - 11/01/2026
 - Versão para lançamento


   # Versão 2026.15.02.12 - 15/02/2026
 - melhorias na consulta de sugestões de amigos
 - notificações Push
 - ajustes no logo versões para aplicativos
 - Adicionado Admob

 # Versão 2026.19.02.14
  - Ajustes nos logos
  - Ajustes em notificações

  # Versão 2026.25.02.18
  - Ajuste tela do perfil do amigo, pois não estava abrindo;
  
  
  # Versão 2026.15.03.19
   - Adição de comunidade;
   - Adição de ranking;
   - Adição de Selos;
   - Melhoria perfil dos amigos