// swift-tools-version: 5.9
import PackageDescription

// The name must be the npm name in Capacitor's spelling (stackd-flora-native ->
// StackdFloraNative): `cap sync ios` writes that name into the app's package.
let package = Package(
    name: "StackdFloraNative",
    platforms: [.iOS(.v17)],
    products: [
        .library(
            name: "StackdFloraNative",
            targets: ["StackdFloraPlugin"])
    ],
    dependencies: [
        .package(url: "https://github.com/ionic-team/capacitor.git", from: "9.0.0")
    ],
    targets: [
        .target(
            name: "StackdFloraPlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor")
            ],
            path: "ios/Sources/StackdFloraPlugin")
    ]
)
