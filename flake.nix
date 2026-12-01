{
  description = "Kiln";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs = { self, nixpkgs }:
    let
      system = "x86_64-linux";
      pkgs = import nixpkgs { inherit system; };
    in {
      devShells.${system}.default = pkgs.mkShell {
        packages = with pkgs; [
          bun
          nodejs
          postgresql
          git
          pkg-config
          pixman
          cairo
          pango
          libpng
          libjpeg
          giflib
          librsvg
        ];
      };
    };
}
