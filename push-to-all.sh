#!/bin/bash

branches=$(git branch --show-current)

# Define remote-user mapping
REMOTES=("org1" "org2" "org3")
EMAILS=("omar.melendrez@gmail.com" "omar.melendrez@slickdigital.io" "omar@seattlesoftwaredevelopers.com")

# Loop through remotes
for i in "${!REMOTES[@]}"; do
    remote="${REMOTES[$i]}"
    email="${EMAILS[$i]}"
    
    echo "Pushing to $remote with email $email..."
    
    GIT_AUTHOR_NAME="Omar Melendrez" GIT_COMMITTER_NAME="Omar Melendrez" \
    GIT_AUTHOR_EMAIL="$email" GIT_COMMITTER_EMAIL="$email" git push "$remote" "$branches"
done

echo "All remotes updated!"
